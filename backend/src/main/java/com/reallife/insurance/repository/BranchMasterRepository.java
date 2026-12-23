package com.reallife.insurance.repository;

import com.reallife.insurance.entity.BranchMaster;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BranchMasterRepository extends JpaRepository<BranchMaster, String> {

    List<BranchMaster> findAllByOrderByBranchCodeAsc();

    @Query("""
            SELECT b FROM BranchMaster b
            WHERE LOWER(b.branchCode) LIKE LOWER(CONCAT('%', :query, '%')) ESCAPE '\\'
               OR LOWER(b.branchName) LIKE LOWER(CONCAT('%', :query, '%')) ESCAPE '\\'
               OR LOWER(b.city) LIKE LOWER(CONCAT('%', :query, '%')) ESCAPE '\\'
            ORDER BY b.branchCode ASC
            """)
    List<BranchMaster> searchByCodeNameOrCity(@Param("query") String query);
}
