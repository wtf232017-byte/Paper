package com.papercollider.pdf;

import com.papercollider.model.EvidenceSpan;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.apache.pdfbox.util.Matrix;
import org.springframework.stereotype.Service;

import java.awt.geom.Rectangle2D;
import java.io.IOException;
import java.io.Writer;
import java.util.ArrayList;
import java.util.List;

@Service
public class PdfParseService {
    public List<EvidenceSpan> parse(byte[] bytes) throws IOException {
        try (PDDocument document = Loader.loadPDF(bytes)) {
            ParagraphStripper stripper = new ParagraphStripper();
            stripper.setSortByPosition(true);
            stripper.writeText(document, Writer.nullWriter());
            return stripper.spans;
        }
    }

    private static class ParagraphStripper extends PDFTextStripper {
        private final List<EvidenceSpan> spans = new ArrayList<>();
        private final StringBuilder paragraph = new StringBuilder();
        private final List<List<Double>> boxes = new ArrayList<>();
        private final StringBuilder line = new StringBuilder();
        private Rectangle2D bounds;
        private int paragraphIndex;

        @Override
        protected void startPage(PDPage page) {
            paragraphIndex = 0;
        }

        @Override
        protected void writeString(String text, List<TextPosition> positions) {
            line.append(text);
            for (TextPosition position : positions) {
                // PDFBox 已把字符基线平移到 CropBox 局部坐标；这里尚未应用页面旋转。
                Matrix matrix = position.getTextMatrix();
                double x = matrix.getTranslateX(), y = matrix.getTranslateY();
                double endX = position.getEndX(), endY = position.getEndY();
                double upX = matrix.getShearX(), upY = matrix.getScaleY();
                double length = Math.hypot(upX, upY);
                double scale = length == 0 ? 0 : position.getHeightDir() / length;
                if (bounds == null) bounds = new Rectangle2D.Double(x, y, 0, 0);
                bounds.add(x, y);
                bounds.add(endX, endY);
                bounds.add(x + upX * scale, y + upY * scale);
                bounds.add(endX + upX * scale, endY + upY * scale);
            }
        }

        @Override
        protected void writeWordSeparator() {
            line.append(' ');
        }

        @Override
        protected void writeLineSeparator() {
            finishLine();
        }

        // PDFTextStripper 根据相邻基线的间距和缩进识别段落边界。
        @Override
        protected void writeParagraphEnd() {
            finishParagraph();
        }

        @Override
        protected void endPage(PDPage page) {
            finishParagraph();
        }

        private void finishLine() {
            String text = line.toString().strip();
            if (bounds != null && !text.isEmpty()) {
                List<Double> box = visibleBox(bounds, getCurrentPage());
                if (box.get(0) < box.get(2) && box.get(1) < box.get(3)) {
                    if (!paragraph.isEmpty()) paragraph.append('\n');
                    paragraph.append(text);
                    boxes.add(box);
                }
            }
            line.setLength(0);
            bounds = null;
        }

        private void finishParagraph() {
            finishLine();
            if (!boxes.isEmpty()) {
                spans.add(new EvidenceSpan(getCurrentPageNo(), paragraphIndex++, paragraph.toString(), List.copyOf(boxes)));
                paragraph.setLength(0);
                boxes.clear();
            }
        }
    }

    private static List<Double> visibleBox(Rectangle2D bounds, PDPage page) {
        PDRectangle crop = page.getCropBox(); // PDFBox 在缺省时返回 MediaBox。
        double left = clamp(bounds.getMinX() / crop.getWidth());
        double right = clamp(bounds.getMaxX() / crop.getWidth());
        double bottom = clamp(bounds.getMinY() / crop.getHeight());
        double top = clamp(bounds.getMaxY() / crop.getHeight());
        return switch (page.getRotation()) {
            case 90 -> List.of(bottom, left, top, right);
            case 180 -> List.of(1 - right, bottom, 1 - left, top);
            case 270 -> List.of(1 - top, 1 - right, 1 - bottom, 1 - left);
            default -> List.of(left, 1 - top, right, 1 - bottom);
        };
    }

    private static double clamp(double value) {
        return Math.max(0, Math.min(1, value));
    }
}
