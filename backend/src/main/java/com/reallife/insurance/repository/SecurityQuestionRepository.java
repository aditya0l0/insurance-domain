package com.reallife.insurance.repository;

import com.reallife.insurance.entity.SecurityQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SecurityQuestionRepository extends JpaRepository<SecurityQuestion, String> {

    List<SecurityQuestion> findAllByOrderByQuestIdAsc();
}
