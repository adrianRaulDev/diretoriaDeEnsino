export type Perfil = 'ADMIN' | 'DIRETOR_ENSINO' | 'SUPERVISOR';
export type PerfilOuRole = Perfil | 'COORDENADOR';
export type Funcao = 'COORDENADOR' | 'SUPERVISOR';
export type StatusRotina =
  | 'RASCUNHO'
  | 'ENVIADO_COORDENACAO'
  | 'ENTREGUE_NO_PRAZO'
  | 'AGUARDANDO_LIBERACAO'
  | 'LIBERADO_ATRASO'
  | 'ENTREGUE_FORA_DO_PRAZO'
  | 'PENDENTE';
export type StatusEdicao = 'NENHUMA' | 'AGUARDANDO_APROVACAO' | 'LIBERADA' | 'RECUSADA';
export type StatusSolicitacao = 'PENDENTE' | 'APROVADA' | 'RECUSADA';

export type DiaSemana = 'SEGUNDA' | 'TERCA' | 'QUARTA' | 'QUINTA' | 'SEXTA';
export type Turno = 'MATUTINO' | 'VESPERTINO';
export type TipoAcao = 'ACOMPANHAMENTO' | 'FORMACAO' | 'PLANEJAMENTO' | 'REUNIAO';
export type Deslocamento = 'APLICA' | 'NAO_SE_APLICA';
export type TipoNotificacao =
  | 'ROTINA_ENVIADA'
  | 'ROTINA_ENVIADA_COORDENACAO'
  | 'BLOCO_COORDENACAO_ENVIADO'
  | 'SOLICITACAO_REABERTURA'
  | 'REABERTURA_LIBERADA'
  | 'SOLICITACAO_EDICAO'
  | 'EDICAO_APROVADA'
  | 'EDICAO_RECUSADA'
  | 'ROTINA_EDITADA';

export interface LoginResponse {
  token: string;
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  funcao?: Funcao;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
}

export interface CoordenacaoOpcaoDto {
  id: string;
  nome: string;
}

export interface CoordenacaoResponse {
  id: string;
  nome: string;
  coordenadorId?: string | null;
  coordenadorNome?: string | null;
  prazoInternoDiaOffset: number;
  prazoInternoHora: string;
  ativa: boolean;
  totalMembros: number;
}

export interface EnvioBlocoResponse {
  id: string;
  coordenacaoId: string;
  coordenacaoNome: string;
  dataInicioSemana: string;
  enviadoPorNome: string;
  dataEnvio: string;
  totalEnviadasNoBloco: number;
  totalPendentesNoBloco: number;
  observacao?: string | null;
}

export interface EscolaResponse {
  id: string;
  nome: string;
  endereco?: string;
  ativa: boolean;
}

export interface UsuarioResponse {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  funcao?: Funcao;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
  divisao?: string | null;
  ativo: boolean;
  escolas: EscolaResponse[];
}

export interface SolicitacaoAcessoResponse {
  id: string;
  nome: string;
  email: string;
  perfilSolicitado: Perfil;
  funcaoSolicitada?: Funcao;
  coordenacaoSolicitadaId?: string | null;
  coordenacaoSolicitadaNome?: string | null;
  divisaoSolicitada?: string | null;
  observacao?: string;
  status: StatusSolicitacao;
  motivoRecusa?: string;
  criadoEm: string;
  analisadoEm?: string;
}

export interface MailSettingsResponse {
  ativo: boolean;
  host: string | null;
  porta: number;
  usuario: string | null;
  senhaConfigurada: boolean;
  remetenteEmail: string | null;
  remetenteNome: string;
  usarTls: boolean;
  usarSsl: boolean;
  appUrl: string | null;
  atualizadoEm?: string;
}

export interface ItemRotaDto {
  id?: string;
  diaSemana: DiaSemana;
  dataAtividade: string;
  turno: Turno;
  acao: TipoAcao;
  escolaId: string | null;
  localDescricao: string;
  deslocamento: Deslocamento;
  descricao: string;
}

export interface AlteracaoCampoDto {
  diaSemana: string;
  turno: string;
  campo: string;
  valorAnterior: string;
  valorNovo: string;
}

export interface RotinaVersaoResponse {
  id: string;
  numeroVersao: number;
  statusNoMomento: StatusRotina;
  statusNoMomentoLabel: string;
  motivoEdicao?: string;
  alteradoPorNome?: string;
  aprovadoPorNome?: string;
  criadoEm: string;
  alteracoes: AlteracaoCampoDto[];
  itens: ItemRotaDto[];
}

export interface RotinaResponse {
  id: string;
  usuarioId: string;
  responsavelNome: string;
  funcao?: Funcao;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
  dataInicioSemana: string;
  prazoLimite: string;
  prazoInternoLimite?: string | null;
  atrasoPrazoInterno: boolean;
  blocoCoordenacaoEnviado: boolean;
  podeEditarLivremente: boolean;
  status: StatusRotina;
  statusLabel: string;
  justificativaAtraso?: string;
  justificativaPdfNome?: string | null;
  justificativaPdfTamanho?: number | null;
  dataEnvio?: string;
  dataEnvioCoordenacao?: string | null;
  dataLiberacao?: string;
  editada: boolean;
  versaoAtual: number;
  ultimaEdicaoEm?: string | null;
  statusEdicao: StatusEdicao;
  motivoSolicitacaoEdicao?: string | null;
  motivoRecusaEdicao?: string | null;
  itens: ItemRotaDto[];
}

export interface ResumoEntregaSemanal {
  usuarioId: string;
  responsavel: string;
  funcao: string;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
  divisao?: string | null;
  status: StatusRotina;
  rotinaId: string | null;
  dataEnvio: string | null;
  dataEnvioCoordenacao?: string | null;
  atrasoPrazoInterno?: boolean;
  justificativaAtraso: string | null;
  justificativaPdfNome?: string | null;
  justificativaPdfTamanho?: number | null;
  editada?: boolean;
  versaoAtual?: number;
  ultimaEdicaoEm?: string | null;
  statusEdicao?: StatusEdicao;
  motivoSolicitacaoEdicao?: string | null;
}

export interface BlocoCoordenacaoResumo {
  coordenacaoId: string;
  coordenacaoNome: string;
  coordenadorId?: string | null;
  coordenadorNome?: string | null;
  prazoInternoDiaOffset: number;
  prazoInternoHora: string;
  prazoInternoLimite?: string | null;
  blocoEnviado: boolean;
  dataEnvioBloco?: string | null;
  enviadoPorNome?: string | null;
  observacaoBloco?: string | null;
  totalMembros: number;
  entreguesNoPrazo: number;
  entreguesForaDoPrazo: number;
  enviadasCoordenacao: number;
  aguardandoLiberacao: number;
  aguardandoEdicao: number;
  pendentes: number;
}

export interface DashboardSemanalResponse {
  totalSupervisores: number;
  entreguesNoPrazo: number;
  entreguesForaDoPrazo: number;
  enviadasCoordenacao: number;
  aguardandoLiberacao: number;
  aguardandoEdicao: number;
  pendentes: number;
  blocos: BlocoCoordenacaoResumo[];
  entregas: ResumoEntregaSemanal[];
}

export interface VisitasEscolaMes {
  supervisor: string;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
  escola: string;
  totalVisitas: number;
}

export interface NotificacaoResponse {
  id: string;
  rotinaId: string | null;
  tipo: TipoNotificacao;
  mensagem: string;
  lida: boolean;
  criadoEm: string;
}

export interface ConfiguracaoPrazo {
  diaOffset: number;
  horaLimite: string;
  atualizadoPorNome?: string;
  atualizadoEm?: string;
}

export interface SyncQueueItem {
  id: string;
  rotinaId: string;
  dataInicioSemana: string;
  itens: ItemRotaDto[];
  queuedAt: string;
}

export type TipoPeriodoRelatorio =
  | 'SEMANAL'
  | 'MENSAL'
  | 'BIMESTRE'
  | 'TRIMESTRE'
  | 'SEMESTRE'
  | 'ANUAL'
  | 'PERSONALIZADO';

export interface FiltroRelatorioPeriodo {
  tipoPeriodo: TipoPeriodoRelatorio;
  ano: number;
  numeroPeriodo: number | null;
  dataInicio: string;
  dataFim: string;
  coordenacaoId: string;
  divisao: string;
  status: '' | 'ENTREGUE_NO_PRAZO' | 'ENTREGUE_FORA_DO_PRAZO';
  apenasEditadas: boolean;
  incluirHistorico: boolean;
}

export interface RelatorioRotinaItemDto {
  rotinaId: string;
  usuarioId: string;
  responsavel: string;
  funcao?: string | null;
  coordenacaoId?: string | null;
  coordenacaoNome?: string | null;
  divisao?: string | null;
  dataInicioSemana: string;
  status: StatusRotina;
  statusLabel: string;
  dataEnvio?: string | null;
  editada: boolean;
  versaoAtual: number;
  totalVisitasCampo: number;
  possuiPdfJustificativa: boolean;
  justificativaPdfNome?: string | null;
}

export interface RelatorioPeriodoResumoResponse {
  periodoDescricao: string;
  dataInicio: string;
  dataFim: string;
  totalRotinas: number;
  entreguesNoPrazo: number;
  entreguesForaDoPrazo: number;
  totalEditadas: number;
  totalTurnos: number;
  totalVisitasCampo: number;
  porAcao: Record<string, number>;
  porDivisao: Record<string, number>;
  divisoesDisponiveis: string[];
  coordenacoesDisponiveis: CoordenacaoOpcaoDto[];
  rotinas: RelatorioRotinaItemDto[];
}

export interface MeuHistoricoRotinaItem {
  id: string;
  dataInicioSemana: string;
  prazoLimite: string;
  status: StatusRotina;
  statusLabel: string;
  dataEnvio?: string | null;
  dataEnvioCoordenacao?: string | null;
  editada: boolean;
  versaoAtual: number;
  ultimaEdicaoEm?: string | null;
  statusEdicao: StatusEdicao;
  motivoSolicitacaoEdicao?: string | null;
  justificativaAtraso?: string | null;
  justificativaPdfNome?: string | null;
  totalTurnos: number;
  totalVisitasCampo: number;
}
