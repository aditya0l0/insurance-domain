package com.reallife.insurance.repository;

import com.reallife.insurance.entity.PlanMaster;
import com.reallife.insurance.entity.PlanStatus;
import com.reallife.insurance.entity.PlanType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PlanMasterRepository extends JpaRepository<PlanMaster, String> {

    @EntityGraph(attributePaths = "branch")
    @Query("""
            SELECT p FROM PlanMaster p
            WHERE (:branchCode IS NULL OR p.branch.branchCode = :branchCode)
              AND (:planType IS NULL OR p.planType = :planType)
              AND (:status IS NULL OR p.status = :status)
              AND (:search IS NULL
                   OR LOWER(p.planCode) LIKE LOWER(CONCAT('%', :search, '%')) ESCAPE '\\'
                   OR LOWER(p.planName) LIKE LOWER(CONCAT('%', :search, '%')) ESCAPE '\\'
                   OR LOWER(p.details) LIKE LOWER(CONCAT('%', :search, '%')) ESCAPE '\\')
            ORDER BY p.planCode ASC
            """)
    List<PlanMaster> findFilteredPlans(
            @Param("branchCode") String branchCode,
            @Param("planType") PlanType planType,
            @Param("status") PlanStatus status,
            @Param("search") String search
    );

    @EntityGraph(attributePaths = "branch")
    Optional<PlanMaster> findWithBranchByPlanCode(String planCode);

    @EntityGraph(attributePaths = "branch")
    Optional<PlanMaster> findWithBranchByPlanCodeAndStatus(String planCode, PlanStatus status);

    boolean existsByBranchBranchCode(String branchCode);
}
