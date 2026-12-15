package com.reallife.insurance.controller;

import com.reallife.insurance.dto.BranchCreateRequest;
import com.reallife.insurance.dto.BranchResponse;
import com.reallife.insurance.dto.BranchUpdateRequest;
import com.reallife.insurance.service.BranchService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/branches")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBranchController {

    private final BranchService branchService;

    public AdminBranchController(BranchService branchService) {
        this.branchService = branchService;
    }

    @GetMapping
    public ResponseEntity<List<BranchResponse>> listBranches(
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(branchService.listBranches(search));
    }

    @GetMapping("/{branchCode}")
    public ResponseEntity<BranchResponse> getBranch(@PathVariable String branchCode) {
        return ResponseEntity.ok(branchService.getBranch(branchCode));
    }

    @PostMapping
    public ResponseEntity<BranchResponse> createBranch(@Valid @RequestBody BranchCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(branchService.createBranch(request));
    }

    @PutMapping("/{branchCode}")
    public ResponseEntity<BranchResponse> updateBranch(
            @PathVariable String branchCode,
            @Valid @RequestBody BranchUpdateRequest request) {
        return ResponseEntity.ok(branchService.updateBranch(branchCode, request));
    }

    @DeleteMapping("/{branchCode}")
    public ResponseEntity<Void> deleteBranch(@PathVariable String branchCode) {
        branchService.deleteBranch(branchCode);
        return ResponseEntity.noContent().build();
    }
}
