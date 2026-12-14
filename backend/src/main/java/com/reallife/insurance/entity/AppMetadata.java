package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "app_metadata")
public class AppMetadata {

    @Id
    @Column(name = "meta_key", length = 64, nullable = false)
    private String metaKey;

    @Column(name = "meta_value", length = 255, nullable = false)
    private String metaValue;

    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private Instant updatedAt;

    protected AppMetadata() {
    }

    public AppMetadata(String metaKey, String metaValue) {
        this.metaKey = metaKey;
        this.metaValue = metaValue;
    }

    public String getMetaKey() {
        return metaKey;
    }

    public String getMetaValue() {
        return metaValue;
    }

    public void setMetaValue(String metaValue) {
        this.metaValue = metaValue;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
