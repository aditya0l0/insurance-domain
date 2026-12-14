package com.reallife.insurance.security;

import com.reallife.insurance.entity.RoleMaster;
import com.reallife.insurance.entity.UserLogin;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;

public class AuthenticatedUser implements UserDetails {

    private final Long userId;
    private final String username;
    private final String passwordHash;
    private final boolean active;
    private final List<String> roles;
    private final List<GrantedAuthority> authorities;

    public AuthenticatedUser(
            Long userId,
            String username,
            String passwordHash,
            boolean active,
            List<String> roles) {
        this.userId = userId;
        this.username = username;
        this.passwordHash = passwordHash;
        this.active = active;
        this.roles = List.copyOf(roles);
        this.authorities = this.roles.stream()
                .<GrantedAuthority>map(SimpleGrantedAuthority::new)
                .toList();
    }

    public static AuthenticatedUser from(UserLogin user) {
        List<String> roleNames = user.getRoles().stream()
                .map(RoleMaster::getRoleName)
                .distinct()
                .sorted(Comparator.naturalOrder())
                .toList();
        return new AuthenticatedUser(
                user.getUserId(),
                user.getUsername(),
                user.getPasswordHash(),
                user.isActive(),
                roleNames
        );
    }

    public Long getUserId() {
        return userId;
    }

    public List<String> getRoles() {
        return roles;
    }

    public String getPrimaryRole() {
        if (roles.contains("ROLE_ADMIN")) {
            return "ROLE_ADMIN";
        }
        if (roles.contains("ROLE_AGENT")) {
            return "ROLE_AGENT";
        }
        if (roles.contains("ROLE_USER")) {
            return "ROLE_USER";
        }
        return roles.isEmpty() ? null : roles.getFirst();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }
}
