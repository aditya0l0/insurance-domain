package com.reallife.insurance.repository;

import com.reallife.insurance.entity.TdsMaster;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TdsMasterRepository extends JpaRepository<TdsMaster, String> {

    List<TdsMaster> findAllByOrderByTdsIdAsc();
}
