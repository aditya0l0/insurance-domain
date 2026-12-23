package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "plan_master")
public class PlanMaster implements Persistable<String> {

    @Id
    @Column(name = "plan_code", length = 12, nullable = false)
    private String planCode;

    @Transient
    private boolean isNew = true;

    @Column(name = "plan_name", length = 60, nullable = false)
    private String planName;

    @Enumerated(EnumType.STRING)
    @Column(name = "plan_type", length = 15, nullable = false)
    private PlanType planType;

    @Column(name = "policy_period", nullable = false)
    private Integer policyPeriod;

    @Column(name = "interest_rate", precision = 4, scale = 2, nullable = false)
    private BigDecimal interestRate;

    @Column(name = "total_amt", precision = 12, scale = 2, nullable = false)
    private BigDecimal totalAmt;

    @Column(name = "return_amt", precision = 12, scale = 2, nullable = false)
    private BigDecimal returnAmt;

    @Column(name = "created_by", length = 30, nullable = false, updatable = false)
    private String createdBy;

    @Column(name = "created_date", nullable = false)
    private LocalDate createdDate;

    @Column(name = "details", length = 250, nullable = false)
    private String details;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 10, nullable = false)
    private PlanStatus status = PlanStatus.Active;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_code", nullable = false)
    private BranchMaster branch;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PlanMaster() {
    }

    public PlanMaster(
            String planCode,
            String planName,
            PlanType planType,
            Integer policyPeriod,
            BigDecimal interestRate,
            BigDecimal totalAmt,
            BigDecimal returnAmt,
            String createdBy,
            LocalDate createdDate,
            String details,
            PlanStatus status,
            BranchMaster branch) {
        this.planCode = planCode;
        this.planName = planName;
        this.planType = planType;
        this.policyPeriod = policyPeriod;
        this.interestRate = interestRate;
        this.totalAmt = totalAmt;
        this.returnAmt = returnAmt;
        this.createdBy = createdBy;
        this.createdDate = createdDate;
        this.details = details;
        this.status = status != null ? status : PlanStatus.Active;
        this.branch = branch;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.status == null) {
            this.status = PlanStatus.Active;
        }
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
        return planCode;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    public String getPlanCode() {
        return planCode;
    }

    public String getPlanName() {
        return planName;
    }

    public void setPlanName(String planName) {
        this.planName = planName;
    }

    public PlanType getPlanType() {
        return planType;
    }

    public void setPlanType(PlanType planType) {
        this.planType = planType;
    }

    public Integer getPolicyPeriod() {
        return policyPeriod;
    }

    public void setPolicyPeriod(Integer policyPeriod) {
        this.policyPeriod = policyPeriod;
    }

    public BigDecimal getInterestRate() {
        return interestRate;
    }

    public void setInterestRate(BigDecimal interestRate) {
        this.interestRate = interestRate;
    }

    public BigDecimal getTotalAmt() {
        return totalAmt;
    }

    public void setTotalAmt(BigDecimal totalAmt) {
        this.totalAmt = totalAmt;
    }

    public BigDecimal getReturnAmt() {
        return returnAmt;
    }

    public void setReturnAmt(BigDecimal returnAmt) {
        this.returnAmt = returnAmt;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public LocalDate getCreatedDate() {
        return createdDate;
    }

    public void setCreatedDate(LocalDate createdDate) {
        this.createdDate = createdDate;
    }

    public String getDetails() {
        return details;
    }

    public void setDetails(String details) {
        this.details = details;
    }

    public PlanStatus getStatus() {
        return status;
    }

    public void setStatus(PlanStatus status) {
        this.status = status;
    }

    public BranchMaster getBranch() {
        return branch;
    }

    public void setBranch(BranchMaster branch) {
        this.branch = branch;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
