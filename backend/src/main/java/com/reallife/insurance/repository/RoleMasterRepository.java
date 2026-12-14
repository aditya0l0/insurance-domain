package com.reallife.insurance.repository;

import com.reallife.insurance.entity.RoleMaster;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoleMasterRepository extends JpaRepository<RoleMaster, Integer> {

    List<RoleMaster> findByUser_UserIdOrderByRoleNameAsc(Long userId);
}
