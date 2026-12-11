package com.sistema.rotinas.util;

import com.sistema.rotinas.domain.enums.TipoPeriodoRelatorio;
import com.sistema.rotinas.exception.BusinessException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;

public final class PeriodoRelatorioCalculator {

    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final String[] MESES = {
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    };

    public record IntervaloRelatorio(
        LocalDate inicio,
        LocalDate fimInclusivo,
        String descricao,
        String slugArquivo
    ) {}

    private PeriodoRelatorioCalculator() {}

    public static IntervaloRelatorio calcular(
        TipoPeriodoRelatorio tipo,
        Integer ano,
        Integer numeroPeriodo,
        LocalDate dataInicio,
        LocalDate dataFim
    ) {
        TipoPeriodoRelatorio efetivo = tipo != null ? tipo : TipoPeriodoRelatorio.SEMANAL;
        int anoRef = ano != null ? ano : LocalDate.now().getYear();

        return switch (efetivo) {
            case SEMANAL -> {
                LocalDate base = dataInicio != null ? dataInicio : LocalDate.now();
                LocalDate segunda = base.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                LocalDate sexta = segunda.plusDays(4);
                yield new IntervaloRelatorio(
                    segunda,
                    segunda,
                    "Semana de " + segunda.format(DATE_BR) + " a " + sexta.format(DATE_BR),
                    "semana-" + segunda
                );
            }
            case MENSAL -> {
                int mes = validarFaixa(numeroPeriodo, 1, 12, "Mês");
                LocalDate ini = LocalDate.of(anoRef, mes, 1);
                LocalDate fim = ini.withDayOfMonth(ini.lengthOfMonth());
                yield new IntervaloRelatorio(
                    ini,
                    fim,
                    MESES[mes - 1] + "/" + anoRef + " (" + ini.format(DATE_BR) + " a " + fim.format(DATE_BR) + ")",
                    String.format(Locale.ROOT, "mensal-%d-%02d", anoRef, mes)
                );
            }
            case BIMESTRE -> {
                int num = validarFaixa(numeroPeriodo, 1, 6, "Bimestre");
                int mesIni = (num - 1) * 2 + 1;
                LocalDate ini = LocalDate.of(anoRef, mesIni, 1);
                LocalDate fim = ini.plusMonths(2).minusDays(1);
                yield new IntervaloRelatorio(
                    ini,
                    fim,
                    num + "º Bimestre/" + anoRef + " (" + ini.format(DATE_BR) + " a " + fim.format(DATE_BR) + ")",
                    String.format(Locale.ROOT, "%d-bimestre-%d", num, anoRef)
                );
            }
            case TRIMESTRE -> {
                int num = validarFaixa(numeroPeriodo, 1, 4, "Trimestre");
                int mesIni = (num - 1) * 3 + 1;
                LocalDate ini = LocalDate.of(anoRef, mesIni, 1);
                LocalDate fim = ini.plusMonths(3).minusDays(1);
                yield new IntervaloRelatorio(
                    ini,
                    fim,
                    num + "º Trimestre/" + anoRef + " (" + ini.format(DATE_BR) + " a " + fim.format(DATE_BR) + ")",
                    String.format(Locale.ROOT, "%d-trimestre-%d", num, anoRef)
                );
            }
            case SEMESTRE -> {
                int num = validarFaixa(numeroPeriodo, 1, 2, "Semestre");
                int mesIni = (num - 1) * 6 + 1;
                LocalDate ini = LocalDate.of(anoRef, mesIni, 1);
                LocalDate fim = ini.plusMonths(6).minusDays(1);
                yield new IntervaloRelatorio(
                    ini,
                    fim,
                    num + "º Semestre/" + anoRef + " (" + ini.format(DATE_BR) + " a " + fim.format(DATE_BR) + ")",
                    String.format(Locale.ROOT, "%d-semestre-%d", num, anoRef)
                );
            }
            case ANUAL -> {
                LocalDate ini = LocalDate.of(anoRef, 1, 1);
                LocalDate fim = LocalDate.of(anoRef, 12, 31);
                yield new IntervaloRelatorio(
                    ini,
                    fim,
                    "Ano Letivo " + anoRef + " (" + ini.format(DATE_BR) + " a " + fim.format(DATE_BR) + ")",
                    "anual-" + anoRef
                );
            }
            case PERSONALIZADO -> {
                if (dataInicio == null || dataFim == null) {
                    throw new BusinessException("Informe dataInicio e dataFim para o período personalizado.");
                }
                if (dataFim.isBefore(dataInicio)) {
                    throw new BusinessException("A data final não pode ser anterior à data inicial.");
                }
                yield new IntervaloRelatorio(
                    dataInicio,
                    dataFim,
                    "Período de " + dataInicio.format(DATE_BR) + " a " + dataFim.format(DATE_BR),
                    "periodo-" + dataInicio + "-a-" + dataFim
                );
            }
        };
    }

    private static int validarFaixa(Integer numero, int min, int max, String label) {
        if (numero == null || numero < min || numero > max) {
            throw new BusinessException(label + " deve estar entre " + min + " e " + max + ".");
        }
        return numero;
    }
}
