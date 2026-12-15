package com.reallife.insurance.service;

import com.reallife.insurance.dto.CompanyInfoResponse;
import com.reallife.insurance.dto.CompanyInfoUpdateRequest;
import com.reallife.insurance.entity.CompanyInfo;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.CompanyInfoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class CompanyInfoService {

    private final CompanyInfoRepository companyInfoRepository;

    public CompanyInfoService(CompanyInfoRepository companyInfoRepository) {
        this.companyInfoRepository = companyInfoRepository;
    }

    @Transactional(readOnly = true)
    public CompanyInfoResponse getCompanyInfo() {
        CompanyInfo info = companyInfoRepository.findById(CompanyInfo.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Company profile configuration not found"));
        return toResponse(info);
    }

    @Transactional
    public CompanyInfoResponse updateCompanyInfo(CompanyInfoUpdateRequest request) {
        CompanyInfo info = companyInfoRepository.findById(CompanyInfo.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Company profile configuration not found"));

        info.setCompanyName(request.companyName().trim());
        info.setShortName(request.shortName().trim());
        info.setTagline(request.tagline().trim());
        info.setHeadOfficeAddress(request.headOfficeAddress().trim());
        info.setCity(request.city().trim());
        info.setState(request.state().trim());
        info.setPincode(request.pincode().trim());
        info.setContactPhone(request.contactPhone().trim());
        info.setContactEmail(request.contactEmail().trim());
        info.setWebsiteUrl(trimToNull(request.websiteUrl()));
        info.setCinNumber(trimUppercaseToNull(request.cinNumber()));
        info.setPanNumber(trimUppercaseToNull(request.panNumber()));
        info.setFooterText(request.footerText().trim());

        return toResponse(companyInfoRepository.saveAndFlush(info));
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String trimUppercaseToNull(String value) {
        String trimmed = trimToNull(value);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    private CompanyInfoResponse toResponse(CompanyInfo info) {
        return new CompanyInfoResponse(
                info.getCompanyId(),
                info.getCompanyName(),
                info.getShortName(),
                info.getTagline(),
                info.getHeadOfficeAddress(),
                info.getCity(),
                info.getState(),
                info.getPincode(),
                info.getContactPhone(),
                info.getContactEmail(),
                info.getWebsiteUrl(),
                info.getCinNumber(),
                info.getPanNumber(),
                info.getFooterText(),
                info.getUpdatedAt()
        );
    }
}
