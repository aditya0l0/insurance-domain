package com.reallife.insurance.controller;

import com.reallife.insurance.dto.TdsCreateRequest;
import com.reallife.insurance.dto.TdsResponse;
import com.reallife.insurance.dto.TdsUpdateRequest;
import com.reallife.insurance.service.TdsService;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/tds")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTdsController {

    private final TdsService tdsService;

    public AdminTdsController(TdsService tdsService) {
        this.tdsService = tdsService;
    }

    @GetMapping
    public ResponseEntity<List<TdsResponse>> listTdsSlabs() {
        return ResponseEntity.ok(tdsService.listTdsSlabs());
    }

    @GetMapping("/{tdsId}")
    public ResponseEntity<TdsResponse> getTdsSlab(@PathVariable String tdsId) {
        return ResponseEntity.ok(tdsService.getTdsSlab(tdsId));
    }

    @PostMapping
    public ResponseEntity<TdsResponse> createTdsSlab(@Valid @RequestBody TdsCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(tdsService.createTdsSlab(request));
    }

    @PutMapping("/{tdsId}")
    public ResponseEntity<TdsResponse> updateTdsSlab(
            @PathVariable String tdsId,
            @Valid @RequestBody TdsUpdateRequest request) {
        return ResponseEntity.ok(tdsService.updateTdsSlab(tdsId, request));
    }

    @DeleteMapping("/{tdsId}")
    public ResponseEntity<Void> deleteTdsSlab(@PathVariable String tdsId) {
        tdsService.deleteTdsSlab(tdsId);
        return ResponseEntity.noContent().build();
    }
}
