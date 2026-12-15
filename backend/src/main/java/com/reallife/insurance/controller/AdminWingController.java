package com.reallife.insurance.controller;

import com.reallife.insurance.dto.WingRequest;
import com.reallife.insurance.dto.WingResponse;
import com.reallife.insurance.service.WingService;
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
@RequestMapping("/api/admin/wings")
@PreAuthorize("hasRole('ADMIN')")
public class AdminWingController {

    private final WingService wingService;

    public AdminWingController(WingService wingService) {
        this.wingService = wingService;
    }

    @GetMapping
    public ResponseEntity<List<WingResponse>> listWings(
            @RequestParam(name = "branchCode", required = false) String branchCode) {
        return ResponseEntity.ok(wingService.listWings(branchCode));
    }

    @GetMapping("/{wingId}")
    public ResponseEntity<WingResponse> getWing(@PathVariable Long wingId) {
        return ResponseEntity.ok(wingService.getWing(wingId));
    }

    @PostMapping
    public ResponseEntity<WingResponse> createWing(@Valid @RequestBody WingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(wingService.createWing(request));
    }

    @PutMapping("/{wingId}")
    public ResponseEntity<WingResponse> updateWing(
            @PathVariable Long wingId,
            @Valid @RequestBody WingRequest request) {
        return ResponseEntity.ok(wingService.updateWing(wingId, request));
    }

    @DeleteMapping("/{wingId}")
    public ResponseEntity<Void> deleteWing(@PathVariable Long wingId) {
        wingService.deleteWing(wingId);
        return ResponseEntity.noContent().build();
    }
}
