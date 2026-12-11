package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.MailSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MailSettingsRepository extends JpaRepository<MailSettings, Integer> {
}
