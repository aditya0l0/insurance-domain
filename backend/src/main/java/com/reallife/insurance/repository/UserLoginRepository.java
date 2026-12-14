package com.reallife.insurance.repository;

import com.reallife.insurance.entity.UserLogin;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserLoginRepository extends JpaRepository<UserLogin, Long> {

    Optional<UserLogin> findByUsername(String username);

    @Query("""
            SELECT DISTINCT u
            FROM UserLogin u
            LEFT JOIN FETCH u.roles
            LEFT JOIN FETCH u.securityQuestion
            WHERE u.username = :username
            """)
    Optional<UserLogin> findByUsernameWithRoles(@Param("username") String username);
}
