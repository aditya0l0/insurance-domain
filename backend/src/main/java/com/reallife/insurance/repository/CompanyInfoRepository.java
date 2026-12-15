package com.reallife.insurance.repository;

import com.reallife.insurance.entity.CompanyInfo;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyInfoRepository extends JpaRepository<CompanyInfo, Byte> {
}
