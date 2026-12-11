package com.sistema.rotinas.util;

import com.sistema.rotinas.domain.enums.TipoPeriodoRelatorio;
import com.sistema.rotinas.exception.BusinessException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PeriodoRelatorioCalculatorTest {

    @Test
    @DisplayName("Deve calcular corretamente intervalo de bimestre, trimestre, semestre e anual")
    void deveCalcularRecortesAcademicos() {
        var bim = PeriodoRelatorioCalculator.calcular(TipoPeriodoRelatorio.BIMESTRE, 2026, 2, null, null);
        assertThat(bim.inicio()).isEqualTo(LocalDate.of(2026, 3, 1));
        assertThat(bim.fimInclusivo()).isEqualTo(LocalDate.of(2026, 4, 30));

        var tri = PeriodoRelatorioCalculator.calcular(TipoPeriodoRelatorio.TRIMESTRE, 2026, 4, null, null);
        assertThat(tri.inicio()).isEqualTo(LocalDate.of(2026, 10, 1));
        assertThat(tri.fimInclusivo()).isEqualTo(LocalDate.of(2026, 12, 31));

        var sem = PeriodoRelatorioCalculator.calcular(TipoPeriodoRelatorio.SEMESTRE, 2026, 1, null, null);
        assertThat(sem.inicio()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(sem.fimInclusivo()).isEqualTo(LocalDate.of(2026, 6, 30));

        var anual = PeriodoRelatorioCalculator.calcular(TipoPeriodoRelatorio.ANUAL, 2026, null, null, null);
        assertThat(anual.inicio()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(anual.fimInclusivo()).isEqualTo(LocalDate.of(2026, 12, 31));
    }

    @Test
    @DisplayName("Deve rejeitar período personalizado com data final anterior à inicial")
    void deveValidarIntervaloPersonalizado() {
        assertThatThrownBy(() -> PeriodoRelatorioCalculator.calcular(
            TipoPeriodoRelatorio.PERSONALIZADO, null, null,
            LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 1)
        )).isInstanceOf(BusinessException.class);
    }
}
