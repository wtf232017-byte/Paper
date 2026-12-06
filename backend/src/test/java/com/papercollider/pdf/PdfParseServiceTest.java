package com.papercollider.pdf;

import com.papercollider.model.EvidenceSpan;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.junit.jupiter.api.Test;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PdfParseServiceTest {
    private final PdfParseService parser = new PdfParseService();

    @Test
    void croppedAndRotatedPagesHaveTopLeftNormalizedLineBoxes() throws IOException {
        try (PDDocument doc = new PDDocument()) {
            addTextPage(doc, 0, 110, 570);
            addTextPage(doc, 90, 330, 220);
            List<EvidenceSpan> spans = parse(doc);
            assertEquals(List.of(1, 2), spans.stream().map(EvidenceSpan::getPageNumber).toList());
            for (EvidenceSpan span : spans) {
                assertEquals("First line\nSecond line", span.getText());
                assertEquals(0, span.getParagraphIndex());
                assertEquals(2, span.getBboxes().size());
                for (List<Double> box : span.getBboxes()) {
                    assertTrue(box.stream().allMatch(n -> n >= 0 && n <= 1));
                    assertTrue(box.get(0) < box.get(2) && box.get(1) < box.get(3));
                }
            }
            List<Double> first = spans.get(0).getBboxes().get(0);
            assertEquals(0.15, first.get(0), 0.001);
            assertEquals(1 - 470.0 / 600, first.get(3), 0.001);
            assertTrue(first.get(1) < 0.5);
            List<Double> rotated = spans.get(1).getBboxes().get(0);
            assertEquals(0.20, rotated.get(0), 0.001);
            assertEquals(0.70, rotated.get(1), 0.001);
            assertTrue(rotated.get(1) > 0.5);
        }
    }

    @Test
    void halfAndThreeQuarterTurnsUseTheDisplayedPageAxes() throws IOException {
        try (PDDocument doc = new PDDocument()) {
            addTextPage(doc, 180, 110, 220);
            addTextPage(doc, 270, 110, 220);
            List<EvidenceSpan> spans = parse(doc);
            var half = spans.get(0).getBboxes().get(0);
            assertEquals(0.85, half.get(2), 0.001);
            assertEquals(0.20, half.get(1), 0.001);
            var quarter = spans.get(1).getBboxes().get(0);
            assertEquals(0.80, quarter.get(2), 0.001);
            assertEquals(0.85, quarter.get(3), 0.001);
        }
    }

    @Test
    void gapsSeparateParagraphsAndImageOnlyPagesHaveNoSpans() throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage scan = new PDPage();
            doc.addPage(scan);
            try (var content = new PDPageContentStream(doc, scan)) {
                content.drawImage(LosslessFactory.createFromImage(doc,
                        new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB)), 50, 60);
            }
            assertTrue(parse(doc).isEmpty());
            PDPage textPage = new PDPage();
            doc.addPage(textPage);
            try (var content = new PDPageContentStream(doc, textPage)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(60, 650);
                content.showText("Upper paragraph");
                content.newLineAtOffset(0, -500);
                content.showText("Lower paragraph");
                content.endText();
            }
            List<EvidenceSpan> spans = parse(doc);
            assertEquals(List.of("Upper paragraph", "Lower paragraph"), spans.stream().map(EvidenceSpan::getText).toList());
            assertEquals(2, spans.get(0).getPageNumber());
            assertEquals(1, spans.get(1).getParagraphIndex());
            assertTrue(spans.get(0).getBboxes().get(0).get(1) < 0.5);
            assertTrue(spans.get(1).getBboxes().get(0).get(1) > 0.5);
        }
    }

    private static void addTextPage(PDDocument doc, int rotation, int x, int y) throws IOException {
        PDPage page = new PDPage(PDRectangle.LETTER);
        page.setCropBox(new PDRectangle(50, 100, 400, 600));
        page.setRotation(rotation);
        doc.addPage(page);
        try (var content = new PDPageContentStream(doc, page)) {
            content.beginText();
            content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
            content.newLineAtOffset(x, y);
            content.showText("First line");
            content.newLineAtOffset(0, -14);
            content.showText("Second line");
            content.endText();
        }
    }

    private List<EvidenceSpan> parse(PDDocument doc) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        doc.save(bytes);
        return parser.parse(bytes.toByteArray());
    }
}
