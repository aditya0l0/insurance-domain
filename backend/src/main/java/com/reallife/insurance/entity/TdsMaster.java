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

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "tds_master")
public class TdsMaster implements Persistable<String> {

    @Id
    @Column(name = "tds_id", length = 15, nullable = false)
    private String tdsId;

    @Transient
    private boolean isNew = true;

    @Column(name = "tds_limit", precision = 10, scale = 2, nullable = false)
    private BigDecimal tdsLimit;

    @Column(name = "tds_percent", precision = 4, scale = 2, nullable = false)
    private BigDecimal tdsPercent;

    @Column(name = "trans_date", nullable = false)
    private LocalDate transDate;

    @Column(name = "description", length = 100, nullable = false)
    private String description;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TdsMaster() {
    }

    public TdsMaster(
            String tdsId,
            BigDecimal tdsLimit,
            BigDecimal tdsPercent,
            LocalDate transDate,
            String description) {
        this.tdsId = tdsId;
        this.tdsLimit = tdsLimit;
        this.tdsPercent = tdsPercent;
        this.transDate = transDate;
        this.description = description;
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
        return tdsId;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    public String getTdsId() {
        return tdsId;
    }

    public BigDecimal getTdsLimit() {
        return tdsLimit;
    }

    public void setTdsLimit(BigDecimal tdsLimit) {
        this.tdsLimit = tdsLimit;
    }

    public BigDecimal getTdsPercent() {
        return tdsPercent;
    }

    public void setTdsPercent(BigDecimal tdsPercent) {
        this.tdsPercent = tdsPercent;
    }

    public LocalDate getTransDate() {
        return transDate;
    }

    public void setTransDate(LocalDate transDate) {
        this.transDate = transDate;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
