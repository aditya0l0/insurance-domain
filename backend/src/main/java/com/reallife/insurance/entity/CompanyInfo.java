package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "company_info")
public class CompanyInfo {

    public static final byte SINGLETON_ID = 1;

    @Id
    @Column(name = "company_id", nullable = false)
    private Byte companyId;

    @Column(name = "company_name", length = 100, nullable = false)
    private String companyName;

    @Column(name = "short_name", length = 10, nullable = false)
    private String shortName;

    @Column(name = "tagline", length = 150, nullable = false)
    private String tagline;

    @Column(name = "head_office_address", length = 200, nullable = false)
    private String headOfficeAddress;

    @Column(name = "city", length = 50, nullable = false)
    private String city;

    @Column(name = "state", length = 50, nullable = false)
    private String state;

    @Column(name = "pincode", length = 6, nullable = false)
    private String pincode;

    @Column(name = "contact_phone", length = 20, nullable = false)
    private String contactPhone;

    @Column(name = "contact_email", length = 80, nullable = false)
    private String contactEmail;

    @Column(name = "website_url", length = 120)
    private String websiteUrl;

    @Column(name = "cin_number", length = 30)
    private String cinNumber;

    @Column(name = "pan_number", length = 15)
    private String panNumber;

    @Column(name = "footer_text", length = 150, nullable = false)
    private String footerText;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CompanyInfo() {
    }

    public CompanyInfo(
            Byte companyId,
            String companyName,
            String shortName,
            String tagline,
            String headOfficeAddress,
            String city,
            String state,
            String pincode,
            String contactPhone,
            String contactEmail,
            String websiteUrl,
            String cinNumber,
            String panNumber,
            String footerText) {
        this.companyId = companyId;
        this.companyName = companyName;
        this.shortName = shortName;
        this.tagline = tagline;
        this.headOfficeAddress = headOfficeAddress;
        this.city = city;
        this.state = state;
        this.pincode = pincode;
        this.contactPhone = contactPhone;
        this.contactEmail = contactEmail;
        this.websiteUrl = websiteUrl;
        this.cinNumber = cinNumber;
        this.panNumber = panNumber;
        this.footerText = footerText;
    }

    @PrePersist
    @PreUpdate
    protected void onTouch() {
        this.updatedAt = Instant.now();
    }

    public Byte getCompanyId() {
        return companyId;
    }

    public String getCompanyName() {
        return companyName;
    }

    public void setCompanyName(String companyName) {
        this.companyName = companyName;
    }

    public String getShortName() {
        return shortName;
    }

    public void setShortName(String shortName) {
        this.shortName = shortName;
    }

    public String getTagline() {
        return tagline;
    }

    public void setTagline(String tagline) {
        this.tagline = tagline;
    }

    public String getHeadOfficeAddress() {
        return headOfficeAddress;
    }

    public void setHeadOfficeAddress(String headOfficeAddress) {
        this.headOfficeAddress = headOfficeAddress;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getPincode() {
        return pincode;
    }

    public void setPincode(String pincode) {
        this.pincode = pincode;
    }

    public String getContactPhone() {
        return contactPhone;
    }

    public void setContactPhone(String contactPhone) {
        this.contactPhone = contactPhone;
    }

    public String getContactEmail() {
        return contactEmail;
    }

    public void setContactEmail(String contactEmail) {
        this.contactEmail = contactEmail;
    }

    public String getWebsiteUrl() {
        return websiteUrl;
    }

    public void setWebsiteUrl(String websiteUrl) {
        this.websiteUrl = websiteUrl;
    }

    public String getCinNumber() {
        return cinNumber;
    }

    public void setCinNumber(String cinNumber) {
        this.cinNumber = cinNumber;
    }

    public String getPanNumber() {
        return panNumber;
    }

    public void setPanNumber(String panNumber) {
        this.panNumber = panNumber;
    }

    public String getFooterText() {
        return footerText;
    }

    public void setFooterText(String footerText) {
        this.footerText = footerText;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
