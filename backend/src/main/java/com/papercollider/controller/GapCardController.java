package com.papercollider.controller;

import com.papercollider.gap.GapCardService;
import com.papercollider.gap.GapCardService.Card;
import com.papercollider.gap.GapCardService.Draft;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class GapCardController {
    private final GapCardService cards;
    public GapCardController(GapCardService cards) { this.cards = cards; }

    public record Filter(List<String> selectedScopes) {}

    @GetMapping("/workspaces/{id}/gap-cards")
    public List<Card> list(@PathVariable long id) { return cards.list(id); }

    @PostMapping("/workspaces/{id}/gap-cards/draft")
    public Draft draft(@PathVariable long id, @RequestBody(required = false) Filter filter) {
        return cards.draft(id, filter == null ? null : filter.selectedScopes());
    }

    @PostMapping("/workspaces/{id}/gap-cards")
    public Card create(@PathVariable long id, @RequestBody Draft draft) { return cards.create(id, draft); }

    @PutMapping("/gap-cards/{id}")
    public Card update(@PathVariable long id, @RequestBody Draft draft) { return cards.update(id, draft); }

    @DeleteMapping("/gap-cards/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) { cards.delete(id); }

    @GetMapping("/gap-cards/{id}/export")
    public ResponseEntity<String> export(@PathVariable long id) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/markdown; charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"gap-card-" + id + ".md\"")
                .body(cards.export(id));
    }
}
