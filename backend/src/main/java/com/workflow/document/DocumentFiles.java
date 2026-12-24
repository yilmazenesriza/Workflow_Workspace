package com.workflow.document;

import com.workflow.common.ApiErrors;

import java.util.Locale;

final class DocumentFiles {
    private DocumentFiles() {
    }

    record Detected(String contentType, String extension) {
    }

    static Detected detect(String originalFilename, byte[] bytes) {
        Detected detected = fromBytes(bytes);
        String lower = originalFilename == null ? "" : originalFilename.toLowerCase(Locale.ROOT);
        if (!extensionMatches(detected, lower)) {
            throw ApiErrors.bad("Dosya uzantısı içerikle uyuşmuyor");
        }
        return detected;
    }

    private static Detected fromBytes(byte[] bytes) {
        if (isPdf(bytes)) {
            return new Detected("application/pdf", ".pdf");
        }
        if (isJpeg(bytes)) {
            return new Detected("image/jpeg", ".jpg");
        }
        if (isPng(bytes)) {
            return new Detected("image/png", ".png");
        }
        if (isGif(bytes)) {
            return new Detected("image/gif", ".gif");
        }
        if (isWebp(bytes)) {
            return new Detected("image/webp", ".webp");
        }
        throw ApiErrors.bad("Yalnızca PDF, JPG, PNG, GIF veya WEBP yüklenebilir");
    }

    private static boolean extensionMatches(Detected detected, String lower) {
        int dot = lower.lastIndexOf('.');
        if (dot < 0) {
            return true;
        }
        String extension = lower.substring(dot);
        return switch (detected.contentType()) {
            case "application/pdf" -> extension.equals(".pdf");
            case "image/jpeg" -> extension.equals(".jpg") || extension.equals(".jpeg");
            case "image/png" -> extension.equals(".png");
            case "image/gif" -> extension.equals(".gif");
            case "image/webp" -> extension.equals(".webp");
            default -> false;
        };
    }

    static String downloadName(String name, String originalFilename, String contentType) {
        String extension = extensionFor(contentType, originalFilename);
        if (name.toLowerCase(Locale.ROOT).endsWith(extension)) {
            return name;
        }
        if (".jpg".equals(extension) && name.toLowerCase(Locale.ROOT).endsWith(".jpeg")) {
            return name;
        }
        return name + extension;
    }

    private static String extensionFor(String contentType, String originalFilename) {
        if (contentType != null) {
            return switch (contentType) {
                case "image/jpeg" -> ".jpg";
                case "image/png" -> ".png";
                case "image/gif" -> ".gif";
                case "image/webp" -> ".webp";
                default -> ".pdf";
            };
        }
        if (originalFilename != null) {
            String lower = originalFilename.toLowerCase(Locale.ROOT);
            if (lower.endsWith(".jpeg") || lower.endsWith(".jpg")) return ".jpg";
            if (lower.endsWith(".png")) return ".png";
            if (lower.endsWith(".gif")) return ".gif";
            if (lower.endsWith(".webp")) return ".webp";
        }
        return ".pdf";
    }

    private static boolean isPdf(byte[] bytes) {
        return bytes.length >= 4
                && bytes[0] == '%'
                && bytes[1] == 'P'
                && bytes[2] == 'D'
                && bytes[3] == 'F';
    }

    private static boolean isJpeg(byte[] bytes) {
        return bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF;
    }

    private static boolean isPng(byte[] bytes) {
        return bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89
                && bytes[1] == 'P'
                && bytes[2] == 'N'
                && bytes[3] == 'G'
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A;
    }

    private static boolean isGif(byte[] bytes) {
        return bytes.length >= 6
                && bytes[0] == 'G'
                && bytes[1] == 'I'
                && bytes[2] == 'F'
                && bytes[3] == '8'
                && (bytes[4] == '7' || bytes[4] == '9')
                && bytes[5] == 'a';
    }

    private static boolean isWebp(byte[] bytes) {
        return bytes.length >= 12
                && bytes[0] == 'R'
                && bytes[1] == 'I'
                && bytes[2] == 'F'
                && bytes[3] == 'F'
                && bytes[8] == 'W'
                && bytes[9] == 'E'
                && bytes[10] == 'B'
                && bytes[11] == 'P';
    }
}
