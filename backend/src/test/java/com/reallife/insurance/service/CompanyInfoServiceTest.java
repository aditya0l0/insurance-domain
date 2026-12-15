package com.reallife.insurance.service;

import com.reallife.insurance.dto.CompanyInfoResponse;
import com.reallife.insurance.dto.CompanyInfoUpdateRequest;
import com.reallife.insurance.entity.CompanyInfo;
import com.reallife.insurance.exception.ResourceNotFoundException;
import com.reallife.insurance.repository.CompanyInfoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompanyInfoServiceTest {

    @Mock
    private CompanyInfoRepository companyInfoRepository;

    private CompanyInfoService companyInfoService;

    @BeforeEach
    void setUp() {
        companyInfoService = new CompanyInfoService(companyInfoRepository);
    }

    @Test
    void getAndUpdateCompanyInfoWorkOnSingletonRow() {
        CompanyInfo seeded = new CompanyInfo(
                CompanyInfo.SINGLETON_ID,
                "Real Life Creators India Limited",
                "RL",
                "Trusted Insurance & Investment Solutions Across India",
                "Nariman Point",
                "Mumbai",
                "Maharashtra",
                "400021",
                "+91-22-40012200",
                "support@reallifecreators.in",
                "https://www.reallifecreators.in",
                "U66010MH2012PLC234567",
                "AABCR1234F",
                "© 2026 Real Life Creators India Limited."
        );
        when(companyInfoRepository.findById(CompanyInfo.SINGLETON_ID)).thenReturn(Optional.of(seeded));
        when(companyInfoRepository.saveAndFlush(any(CompanyInfo.class))).thenAnswer(inv -> inv.getArgument(0));

        CompanyInfoResponse read = companyInfoService.getCompanyInfo();
        assertThat(read.companyName()).isEqualTo("Real Life Creators India Limited");
        assertThat(read.shortName()).isEqualTo("RL");

        CompanyInfoUpdateRequest updateRequest = new CompanyInfoUpdateRequest(
                " Real Life Creators Financial Services ",
                " RLC ",
                " Empowering Indian Families ",
                " Bandra Kurla Complex ",
                " Mumbai ",
                " Maharashtra ",
                "400051",
                "+91-22-40019999",
                "care@reallifecreators.in",
                "   ",
                " u66010mh2012plc234567 ",
                " aabcr1234f ",
                " © 2026 RLC Financial Services "
        );

        CompanyInfoResponse updated = companyInfoService.updateCompanyInfo(updateRequest);
        assertThat(updated.companyName()).isEqualTo("Real Life Creators Financial Services");
        assertThat(updated.shortName()).isEqualTo("RLC");
        assertThat(updated.websiteUrl()).isNull();
        assertThat(updated.cinNumber()).isEqualTo("U66010MH2012PLC234567");
        assertThat(updated.panNumber()).isEqualTo("AABCR1234F");
    }

    @Test
    void missingSingletonRowThrowsResourceNotFound() {
        when(companyInfoRepository.findById(CompanyInfo.SINGLETON_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> companyInfoService.getCompanyInfo())
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> companyInfoService.updateCompanyInfo(new CompanyInfoUpdateRequest(
                "A", "B", "C", "D", "E", "F", "400001", "0221234567", "a@b.com", null, null, null, "Footer"
        ))).isInstanceOf(ResourceNotFoundException.class);
    }
}
