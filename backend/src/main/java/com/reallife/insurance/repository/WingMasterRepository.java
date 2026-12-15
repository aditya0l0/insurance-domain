package com.reallife.insurance.repository;

import com.reallife.insurance.entity.WingMaster;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WingMasterRepository extends JpaRepository<WingMaster, Long> {

    @EntityGraph(attributePaths = "branch")
    List<WingMaster> findAllByOrderByBranchBranchCodeAscWingAsc();

    @EntityGraph(attributePaths = "branch")
    List<WingMaster> findByBranchBranchCodeOrderByWingAsc(String branchCode);

    @EntityGraph(attributePaths = "branch")
    Optional<WingMaster> findWithBranchByWingId(Long wingId);

    boolean existsByBranchBranchCode(String branchCode);

    boolean existsByBranchBranchCodeAndWingIgnoreCase(String branchCode, String wing);

    boolean existsByBranchBranchCodeAndWingIgnoreCaseAndWingIdNot(String branchCode, String wing, Long wingId);
}
