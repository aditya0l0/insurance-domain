package com.reallife.insurance.controller;

import com.reallife.insurance.dto.CompanyInfoResponse;
import com.reallife.insurance.dto.CompanyInfoUpdateRequest;
import com.reallife.insurance.service.CompanyInfoService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class CompanyInfoController {

    private final CompanyInfoService companyInfoService;

    public CompanyInfoController(CompanyInfoService companyInfoService) {
        this.companyInfoService = companyInfoService;
    }

    @GetMapping("/company")
    public ResponseEntity<CompanyInfoResponse> getCompanyInfo() {
        return ResponseEntity.ok(companyInfoService.getCompanyInfo());
    }

    @PutMapping("/admin/company")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CompanyInfoResponse> updateCompanyInfo(
            @Valid @RequestBody CompanyInfoUpdateRequest request) {
        return ResponseEntity.ok(companyInfoService.updateCompanyInfo(request));
    }
}
