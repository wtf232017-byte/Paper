package com.papercollider.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class PdfSchemaMigration implements ApplicationRunner {
    private final JdbcTemplate jdbc;

    public PdfSchemaMigration(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<String> papers = jdbc.query("PRAGMA table_info(papers)", (row, i) -> row.getString("name"));
        if (!papers.contains("file_name")) {
            jdbc.execute("ALTER TABLE papers ADD COLUMN file_name TEXT");
        }
        if (!papers.contains("stored_path")) {
            jdbc.execute("ALTER TABLE papers ADD COLUMN stored_path TEXT");
        }
        List<String> claims = jdbc.query("PRAGMA table_info(empirical_claims)", (row, i) -> row.getString("name"));
        if (!claims.contains("evidence_span_id")) {
            jdbc.execute("ALTER TABLE empirical_claims ADD COLUMN evidence_span_id INTEGER REFERENCES evidence_spans(id)");
        }
        if (!claims.contains("source_node_id")) {
            jdbc.execute("ALTER TABLE empirical_claims ADD COLUMN source_node_id INTEGER REFERENCES variable_nodes(id)");
        }
        if (!claims.contains("target_node_id")) {
            jdbc.execute("ALTER TABLE empirical_claims ADD COLUMN target_node_id INTEGER REFERENCES variable_nodes(id)");
        }
    }
}
