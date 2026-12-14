package com.reallife.insurance.repository;

import com.reallife.insurance.entity.AppMetadata;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppMetadataRepository extends JpaRepository<AppMetadata, String> {
}
