package com.papercollider.gap;

import com.papercollider.service.WorkspaceService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import java.nio.file.Path;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@DirtiesContext
class GapCardServiceTest {
    @TempDir static Path temp;
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) {
        props.add("spring.datasource.url", () -> "jdbc:sqlite:" + temp.resolve("test.db") + "?foreign_keys=on");
        props.add("papercollider.upload-dir", () -> temp.resolve("uploads").toString());
    }

    @Autowired GapCardService cards;
    @Autowired WorkspaceService workspaces;

    @Test
    void draftsEditsExportsAndRemovesCardsWithRealPageCitations() {
        long wid = workspaces.list().get(0).getId();
        var draft = cards.draft(wid, List.of("自有高熟悉度仓库"));
        assertTrue(draft.researchQuestion().contains("独立研究"));
        assertTrue(draft.relatedCitations().contains("METR"));
        assertTrue(draft.relatedCitations().contains("p.2"));
        assertFalse(draft.relatedCitations().contains("Peng"));
        assertTrue(cards.draft(wid, List.of("未研究条件")).relatedCitations().isEmpty());
        assertTrue(cards.draft(wid, List.of()).researchQuestion().contains("效应方向"));
        var saved = cards.create(wid, draft);
        var second = cards.create(wid, draft);
        var edited = cards.update(saved.id(), new GapCardService.Draft("复核耗时", "条件匹配后耗时如何变化？",
                draft.scopeCondition(), draft.relatedCitations(), draft.suggestedDesign()));
        assertEquals(saved.createdAt(), edited.createdAt());
        assertEquals(edited, cards.list(wid).get(0));
        String markdown = cards.export(edited.id());
        assertTrue(markdown.contains("条件匹配后耗时如何变化？"));
        assertTrue(markdown.contains("p.2"));
        assertTrue(markdown.contains("> 声明：本开题研究问题卡仅代表当前课题文献集留下的待验证研究问题，不代表全领域文献综述结论。"));
        cards.delete(second.id());
        assertEquals(List.of(edited), cards.list(wid));
        workspaces.reset(wid);
        assertTrue(cards.list(wid).isEmpty());
    }
}
