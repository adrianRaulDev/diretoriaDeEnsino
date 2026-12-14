package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.EnvioCoordenacao;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.domain.enums.TipoNotificacao;
import com.sistema.rotinas.dto.admin.CoordenacaoRequest;
import com.sistema.rotinas.dto.admin.CoordenacaoResponse;
import com.sistema.rotinas.dto.coordenacao.EnviarBlocoRequest;
import com.sistema.rotinas.dto.coordenacao.EnvioBlocoResponse;
import com.sistema.rotinas.dto.coordenacao.PrazoInternoRequest;
import com.sistema.rotinas.dto.relatorio.CoordenacaoOpcaoDto;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.exception.PrazoExpiradoException;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EnvioCoordenacaoRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CoordenacaoService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final int TOTAL_TURNOS_SEMANA = 10;

    private final CoordenacaoRepository coordenacaoRepository;
    private final EnvioCoordenacaoRepository envioCoordenacaoRepository;
    private final UsuarioRepository usuarioRepository;
    private final RotinaSemanalRepository rotinaRepository;
    private final ConfiguracaoPrazoService configuracaoPrazoService;
    private final NotificacaoService notificacaoService;
    private final EntityManager entityManager;

    @Transactional(readOnly = true)
    public List<CoordenacaoOpcaoDto> listarAtivasPublicas() {
        return coordenacaoRepository.findAtivasWithCoordenador().stream()
            .map(c -> new CoordenacaoOpcaoDto(c.getId(), c.getNome()))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<CoordenacaoResponse> listarTodas() {
        return coordenacaoRepository.findAllWithCoordenador().stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public CoordenacaoResponse criar(CoordenacaoRequest req) {
        String nome = req.nome().trim();
        if (coordenacaoRepository.existsByNomeIgnoreCase(nome)) {
            throw new BusinessException("Já existe uma coordenação cadastrada com este nome.");
        }

        Usuario coordenador = resolverCoordenador(req.coordenadorId());

        Coordenacao nova = Coordenacao.builder()
            .nome(nome)
            .coordenador(coordenador)
            .prazoInternoDiaOffset(req.prazoInternoDiaOffset() != null ? req.prazoInternoDiaOffset() : -1)
            .prazoInternoHora(req.prazoInternoHora() != null ? req.prazoInternoHora() : LocalTime.of(18, 0))
            .ativa(req.ativa() == null || Boolean.TRUE.equals(req.ativa()))
            .criadoEm(LocalDateTime.now(ZONE_BR))
            .build();

        Coordenacao salva = coordenacaoRepository.save(nova);
        vincularCoordenadorNaEntidade(salva, coordenador);
        return toResponse(salva);
    }

    @Transactional
    public CoordenacaoResponse atualizar(UUID id, CoordenacaoRequest req) {
        Coordenacao coord = coordenacaoRepository.findDetailedById(id)
            .orElseThrow(() -> new EntityNotFoundException("Coordenação não encontrada."));

        String nomeNovo = req.nome().trim();
        if (!coord.getNome().equalsIgnoreCase(nomeNovo) && coordenacaoRepository.existsByNomeIgnoreCase(nomeNovo)) {
            throw new BusinessException("Já existe outra coordenação com este nome.");
        }

        Usuario coordenador = resolverCoordenador(req.coordenadorId());

        coord.setNome(nomeNovo);
        coord.setCoordenador(coordenador);
        if (req.prazoInternoDiaOffset() != null) {
            coord.setPrazoInternoDiaOffset(req.prazoInternoDiaOffset());
        }
        if (req.prazoInternoHora() != null) {
            coord.setPrazoInternoHora(req.prazoInternoHora());
        }
        if (req.ativa() != null) {
            coord.setAtiva(req.ativa());
        }

        Coordenacao salva = coordenacaoRepository.save(coord);
        vincularCoordenadorNaEntidade(salva, coordenador);

        // Mantém divisao legada sincronizada para os membros da coordenação
        List<Usuario> membros = usuarioRepository.findByCoordenacaoIdAndAtivoTrueOrderByNomeAsc(salva.getId());
        for (Usuario m : membros) {
            m.setDivisao(salva.getNome());
        }
        usuarioRepository.saveAll(membros);

        return toResponse(salva);
    }

    @Transactional
    public void excluir(UUID coordenacaoId, Usuario adminLogado) {
        if (adminLogado == null || adminLogado.getPerfil() != Perfil.ADMIN) {
            throw new AccessDeniedException("Somente administradores podem excluir coordenações.");
        }

        coordenacaoRepository.findById(coordenacaoId)
            .orElseThrow(() -> new EntityNotFoundException("Coordenação não encontrada."));

        entityManager.flush();

        // 1. Evita rotinas presas (órfãs lógicas) em ENVIADO_COORDENACAO de uma coordenação removida:
        //    retorna para RASCUNHO para que o funcionário possa editar/enviar normalmente.
        executarLimpeza(
            "UPDATE rotinas_semanais "
                + "SET status = 'RASCUNHO', data_envio_coordenacao = NULL, prazo_interno_limite = NULL, atraso_prazo_interno = FALSE "
                + "WHERE status = 'ENVIADO_COORDENACAO' "
                + "AND usuario_id IN (SELECT id FROM usuarios WHERE coordenacao_id = :cid)",
            coordenacaoId
        );

        // 2. Limpa prazo interno nos rascunhos abertos dos membros desta coordenação
        executarLimpeza(
            "UPDATE rotinas_semanais "
                + "SET prazo_interno_limite = NULL, atraso_prazo_interno = FALSE "
                + "WHERE status = 'RASCUNHO' "
                + "AND usuario_id IN (SELECT id FROM usuarios WHERE coordenacao_id = :cid)",
            coordenacaoId
        );

        // 3. Limpa vínculo (e texto legado divisao) dos usuários e solicitações pendentes para evitar rótulos fantasmas
        executarLimpeza(
            "UPDATE usuarios SET coordenacao_id = NULL, divisao = NULL WHERE coordenacao_id = :cid",
            coordenacaoId
        );
        executarLimpeza(
            "UPDATE solicitacoes_acesso SET coordenacao_solicitada_id = NULL, divisao_solicitada = NULL "
                + "WHERE coordenacao_solicitada_id = :cid AND status = 'PENDENTE'",
            coordenacaoId
        );
        executarLimpeza(
            "UPDATE solicitacoes_acesso SET coordenacao_solicitada_id = NULL WHERE coordenacao_solicitada_id = :cid",
            coordenacaoId
        );

        // 4. Remove histórico de envios de bloco da coordenação e a própria coordenação
        executarLimpeza("DELETE FROM envios_coordenacao WHERE coordenacao_id = :cid", coordenacaoId);
        executarLimpeza("DELETE FROM coordenacoes WHERE id = :cid", coordenacaoId);

        entityManager.clear();
    }

    private void executarLimpeza(String sql, UUID coordenacaoId) {
        entityManager.createNativeQuery(sql)
            .setParameter("cid", coordenacaoId)
            .executeUpdate();
    }

    @Transactional(readOnly = true)
    public CoordenacaoResponse obterMinhaCoordenacao(Usuario usuario) {
        Coordenacao coord = resolverCoordenacaoDoUsuario(usuario);
        return toResponse(coord);
    }

    @Transactional
    public CoordenacaoResponse atualizarPrazoInterno(Usuario usuario, PrazoInternoRequest req) {
        Coordenacao coord = resolverCoordenacaoDoUsuario(usuario);
        coord.setPrazoInternoDiaOffset(req.diaOffset());
        coord.setPrazoInternoHora(req.horaLimite());
        Coordenacao salva = coordenacaoRepository.save(coord);

        if (req.aplicarAosRascunhosAbertos()) {
            LocalDate segundaAtual = LocalDate.now(ZONE_BR)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

            List<RotinaSemanal> rascunhos = rotinaRepository
                .findByUsuarioCoordenacaoIdAndStatusAndDataInicioSemanaGreaterThanEqual(
                    salva.getId(), StatusRotina.RASCUNHO, segundaAtual
                );

            for (RotinaSemanal r : rascunhos) {
                r.setPrazoInternoLimite(salva.calcularPrazoInterno(r.getDataInicioSemana()));
            }
            rotinaRepository.saveAll(rascunhos);
        }

        return toResponse(salva);
    }

    @Transactional
    public EnvioBlocoResponse enviarBlocoParaDiretor(UUID coordenacaoIdOpcional, Usuario solicitante, EnviarBlocoRequest req) {
        Coordenacao coord = (coordenacaoIdOpcional != null && solicitante.isGestorDiretoria())
            ? coordenacaoRepository.findDetailedById(coordenacaoIdOpcional)
                .orElseThrow(() -> new EntityNotFoundException("Coordenação não encontrada."))
            : resolverCoordenacaoDoUsuario(solicitante);

        LocalDate segunda = req.dataInicioSemana().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDateTime agora = LocalDateTime.now(ZONE_BR);
        LocalDateTime prazoDiretor = configuracaoPrazoService.calcularPrazoLimite(segunda);

        if (envioCoordenacaoRepository.existsByCoordenacaoIdAndDataInicioSemana(coord.getId(), segunda)) {
            throw new BusinessException(
                "O bloco da coordenação " + coord.getNome() + " para a semana de " + segunda.format(DATE_BR)
                + " já foi enviado à Diretoria de Ensino. Eventuais ajustes ou entregas pendentes devem ser solicitados individualmente ao Diretor de Ensino."
            );
        }

        List<Usuario> membros = usuarioRepository.findByCoordenacaoIdAndAtivoTrueOrderByNomeAsc(coord.getId());
        if (membros.isEmpty()) {
            throw new BusinessException("Nenhum funcionário ativo vinculado a esta coordenação.");
        }

        List<RotinaSemanal> rotinasSemana = rotinaRepository.findByUsuarioCoordenacaoIdAndDataInicioSemana(coord.getId(), segunda);

        // Se o solicitante for o Coordenador da coordenação, valida que a própria rotina dele está completa (10 turnos)
        if (solicitante.isCoordenador()) {
            RotinaSemanal minhaRotina = rotinasSemana.stream()
                .filter(r -> r.getUsuario().getId().equals(solicitante.getId()))
                .findFirst()
                .orElse(null);

            if (minhaRotina == null || minhaRotina.getItens().size() < TOTAL_TURNOS_SEMANA) {
                throw new BusinessException(
                    "Preencha todos os 10 turnos da sua própria rotina semanal antes de enviar o bloco da coordenação ao Diretor de Ensino."
                );
            }

            boolean minhaEntregue = minhaRotina.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO
                || minhaRotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO;

            if (!minhaEntregue && agora.isAfter(minhaRotina.getPrazoLimite())
                && minhaRotina.getStatus() != StatusRotina.LIBERADO_ATRASO) {
                throw new PrazoExpiradoException(
                    "O prazo semanal da Diretoria expirou em " + minhaRotina.getPrazoLimite().format(DATE_TIME_BR)
                    + ". Solicite liberação individual de envio em atraso ao Diretor de Ensino."
                );
            }
        } else if (agora.isAfter(prazoDiretor) && solicitante.getPerfil() != Perfil.ADMIN) {
            throw new PrazoExpiradoException(
                "O prazo semanal da Diretoria expirou em " + prazoDiretor.format(DATE_TIME_BR) + "."
            );
        }

        int entreguesNesteBloco = 0;
        RotinaSemanal rotinaReferenciaNotificacao = null;

        for (RotinaSemanal r : rotinasSemana) {
            boolean ehDoCoordenador = r.getUsuario().getId().equals(solicitante.getId()) && solicitante.isCoordenador();
            boolean prontaDoSupervisor = r.getStatus() == StatusRotina.ENVIADO_COORDENACAO
                && r.getItens().size() >= TOTAL_TURNOS_SEMANA;
            boolean prontaDoCoordenador = ehDoCoordenador
                && (r.getStatus() == StatusRotina.RASCUNHO
                    || r.getStatus() == StatusRotina.ENVIADO_COORDENACAO
                    || r.getStatus() == StatusRotina.LIBERADO_ATRASO)
                && r.getItens().size() >= TOTAL_TURNOS_SEMANA;

            if (prontaDoSupervisor || prontaDoCoordenador) {
                // Preserva atraso estritamente individual: só fica fora do prazo quem teve liberação individual de atraso
                StatusRotina statusFinal = r.getStatus() == StatusRotina.LIBERADO_ATRASO
                    ? StatusRotina.ENTREGUE_FORA_DO_PRAZO
                    : StatusRotina.ENTREGUE_NO_PRAZO;

                r.setStatus(statusFinal);
                r.setDataEnvio(agora);
                rotinaRepository.save(r);
                entreguesNesteBloco++;
                if (rotinaReferenciaNotificacao == null || ehDoCoordenador) {
                    rotinaReferenciaNotificacao = r;
                }
            } else if (r.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO || r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO) {
                entreguesNesteBloco++;
                if (rotinaReferenciaNotificacao == null) {
                    rotinaReferenciaNotificacao = r;
                }
            }
        }

        if (entreguesNesteBloco == 0) {
            throw new BusinessException(
                "Nenhuma rotina completa (10 turnos) está pronta para envio neste bloco."
            );
        }

        int pendentesNoBloco = Math.max(0, membros.size() - entreguesNesteBloco);

        EnvioCoordenacao envio = EnvioCoordenacao.builder()
            .coordenacao(coord)
            .dataInicioSemana(segunda)
            .enviadoPor(solicitante)
            .dataEnvio(agora)
            .totalEnviadasNoBloco(entreguesNesteBloco)
            .totalPendentesNoBloco(pendentesNoBloco)
            .observacao(req.observacao() != null && !req.observacao().isBlank() ? req.observacao().trim() : null)
            .build();

        EnvioCoordenacao salvo = envioCoordenacaoRepository.save(envio);

        if (rotinaReferenciaNotificacao != null) {
            String msg = String.format(
                "Coordenação %s enviou o bloco da semana de %s (%d entregue(s)%s).",
                coord.getNome(),
                segunda.format(DATE_BR),
                entreguesNesteBloco,
                pendentesNoBloco > 0 ? ", " + pendentesNoBloco + " pendente(s)" : ""
            );
            notificacaoService.notificarDiretores(
                rotinaReferenciaNotificacao,
                TipoNotificacao.BLOCO_COORDENACAO_ENVIADO,
                msg
            );
        }

        return new EnvioBlocoResponse(
            salvo.getId(),
            coord.getId(),
            coord.getNome(),
            segunda,
            solicitante.getNome(),
            salvo.getDataEnvio(),
            salvo.getTotalEnviadasNoBloco(),
            salvo.getTotalPendentesNoBloco(),
            salvo.getObservacao()
        );
    }

    public Coordenacao resolverCoordenacaoDoUsuario(Usuario usuario) {
        if (usuario.getCoordenacao() != null) {
            return coordenacaoRepository.findDetailedById(usuario.getCoordenacao().getId())
                .orElseThrow(() -> new EntityNotFoundException("Coordenação vinculada não encontrada."));
        }
        return coordenacaoRepository.findByCoordenadorId(usuario.getId())
            .orElseThrow(() -> new AccessDeniedException(
                "Seu usuário ainda não está vinculado a nenhuma Coordenação. Solicite ao Administrador."
            ));
    }

    private Usuario resolverCoordenador(UUID coordenadorId) {
        if (coordenadorId == null) return null;
        Usuario u = usuarioRepository.findById(coordenadorId)
            .orElseThrow(() -> new EntityNotFoundException("Coordenador selecionado não encontrado."));
        if (u.getPerfil() != Perfil.SUPERVISOR) {
            throw new BusinessException("Selecione um usuário com perfil de Coordenador/Supervisor.");
        }
        return u;
    }

    private void vincularCoordenadorNaEntidade(Coordenacao coord, Usuario coordenador) {
        if (coordenador == null) return;
        coordenador.setFuncao(Funcao.COORDENADOR);
        coordenador.setCoordenacao(coord);
        coordenador.setDivisao(coord.getNome());
        usuarioRepository.save(coordenador);
    }

    private CoordenacaoResponse toResponse(Coordenacao c) {
        return new CoordenacaoResponse(
            c.getId(),
            c.getNome(),
            c.getCoordenador() != null ? c.getCoordenador().getId() : null,
            c.getCoordenador() != null ? c.getCoordenador().getNome() : null,
            c.getPrazoInternoDiaOffset(),
            c.getPrazoInternoHora(),
            c.getAtiva(),
            usuarioRepository.countByCoordenacaoIdAndAtivoTrue(c.getId())
        );
    }
}
