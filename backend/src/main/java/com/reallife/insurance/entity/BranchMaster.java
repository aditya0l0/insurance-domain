package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "branch_master")
public class BranchMaster implements Persistable<String> {

    @Id
    @Column(name = "branch_code", length = 10, nullable = false)
    private String branchCode;

    @Transient
    private boolean isNew = true;

    @Column(name = "branch_name", length = 60, nullable = false)
    private String branchName;

    @Column(name = "enter_date", nullable = false)
    private LocalDate enterDate;

    @Column(name = "address", length = 150, nullable = false)
    private String address;

    @Column(name = "city", length = 40, nullable = false)
    private String city;

    @Column(name = "contact", length = 15, nullable = false)
    private String contact;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected BranchMaster() {
    }

    public BranchMaster(
            String branchCode,
            String branchName,
            LocalDate enterDate,
            String address,
            String city,
            String contact) {
        this.branchCode = branchCode;
        this.branchName = branchName;
        this.enterDate = enterDate;
        this.address = address;
        this.city = city;
        this.contact = contact;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    @PostLoad
    @PostPersist
    protected void markNotNew() {
        this.isNew = false;
    }

    @Override
    public String getId() {
        return branchCode;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    public String getBranchCode() {
        return branchCode;
    }

    public String getBranchName() {
        return branchName;
    }

    public void setBranchName(String branchName) {
        this.branchName = branchName;
    }

    public LocalDate getEnterDate() {
        return enterDate;
    }

    public void setEnterDate(LocalDate enterDate) {
        this.enterDate = enterDate;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getContact() {
        return contact;
    }

    public void setContact(String contact) {
        this.contact = contact;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
