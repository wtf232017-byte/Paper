package com.papercollider.pdf;

import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;

public final class DemoPdf {
    private DemoPdf() {}

    public static byte[] peng() {
        return generate("Peng et al. (2023)", "Task completion time",
                "The group using GitHub Copilot completed the task 55.8% faster.",
                "Study setting", "Participants completed a standardized programming task.");
    }

    public static byte[] metr() {
        return generate("METR (2025)", "Observed completion time",
                "The study found 19% longer completion time with AI tools.",
                "Self-reported speed", "Developers reported a perceived ~20% speedup.");
    }

    private static byte[] generate(String study, String heading1, String text1, String heading2, String text2) {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            page(document, font, study, heading1, text1);
            page(document, font, study, heading2, text2);
            document.save(bytes);
            return bytes.toByteArray();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    private static void page(PDDocument doc, PDType1Font font, String study, String heading, String text)
            throws IOException {
        PDPage page = new PDPage(PDRectangle.LETTER);
        doc.addPage(page);
        try (PDPageContentStream content = new PDPageContentStream(doc, page)) {
            content.beginText();
            content.setFont(font, 11);
            content.newLineAtOffset(54, 715);
            content.showText("PaperCollider  /  Demonstration excerpt  /  " + study);
            content.newLineAtOffset(0, -56);
            content.setFont(font, 24);
            content.showText(heading);
            content.newLineAtOffset(0, -42);
            content.setFont(font, 13);
            content.showText(text);
            content.newLineAtOffset(0, -555);
            content.setFont(font, 10);
            content.showText("Study summary for evidence navigation  /  " + doc.getNumberOfPages());
            content.endText();
        }
    }
}
