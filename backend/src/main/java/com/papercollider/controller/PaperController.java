package com.papercollider.controller;

import com.papercollider.model.EmpiricalClaim;
import com.papercollider.model.Paper;
import com.papercollider.service.PaperService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/papers")
public class PaperController {
    private final PaperService service;

    public PaperController(PaperService service) {
        this.service = service;
    }

    @GetMapping
    public List<Paper> list(@RequestParam(required = false) Long workspaceId) {
        return service.list(workspaceId);
    }

    @PostMapping
    public Paper create(@RequestBody Paper paper) {
        return service.create(paper);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }

    @GetMapping("/{id}/claims")
    public List<EmpiricalClaim> listClaims(@PathVariable long id) {
        return service.listClaims(id);
    }

    @PostMapping("/{id}/claims")
    public EmpiricalClaim addClaim(@PathVariable long id, @RequestBody EmpiricalClaim input) {
        return service.addClaim(id, input);
    }
}
