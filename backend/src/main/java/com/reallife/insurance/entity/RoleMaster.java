package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;

@Entity
@Table(
        name = "role_master",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_role_master_user_role", columnNames = {"user_id", "role_name"})
        }
)
public class RoleMaster {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "role_id", nullable = false)
    private Integer roleId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserLogin user;

    @Column(name = "reg_number", length = 15)
    private String regNumber;

    @Column(name = "role_name", length = 25, nullable = false)
    private String roleName;

    @Column(name = "assign_date", nullable = false)
    private LocalDate assignDate;

    @Column(name = "created_by", length = 25, nullable = false)
    private String createdBy;

    protected RoleMaster() {
    }

    public RoleMaster(
            UserLogin user,
            String regNumber,
            String roleName,
            LocalDate assignDate,
            String createdBy) {
        this.user = user;
        this.regNumber = regNumber;
        this.roleName = roleName;
        this.assignDate = assignDate;
        this.createdBy = createdBy;
    }

    public Integer getRoleId() {
        return roleId;
    }

    public UserLogin getUser() {
        return user;
    }

    public String getRegNumber() {
        return regNumber;
    }

    public void setRegNumber(String regNumber) {
        this.regNumber = regNumber;
    }

    public String getRoleName() {
        return roleName;
    }

    public LocalDate getAssignDate() {
        return assignDate;
    }

    public String getCreatedBy() {
        return createdBy;
    }
}
