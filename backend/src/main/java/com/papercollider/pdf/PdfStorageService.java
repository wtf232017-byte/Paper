package com.papercollider.pdf;

import org.springframework.core.io.FileSystemResource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.*;
import java.util.UUID;

@Service
public class PdfStorageService {
    private final Path uploads;

    public PdfStorageService(@Value("${papercollider.upload-dir:uploads}") String directory) throws IOException {
        uploads = Files.createDirectories(Path.of(directory).toAbsolutePath().normalize());
    }

    public String save(byte[] bytes) {
        if (bytes.length < 5 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D'
                || bytes[3] != 'F' || bytes[4] != '-') {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请上传非空的 PDF 文件");
        }
        String name = UUID.randomUUID() + ".pdf";
        Path target = uploads.resolve(name);
        // 新文件随事务回滚清理，旧文件仅在删除记录成功提交后清理。
        try (var output = Files.newOutputStream(target, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE)) {
            deleteOnCompletion(target, TransactionSynchronization.STATUS_ROLLED_BACK);
            output.write(bytes);
        } catch (IOException ex) {
            throw new UncheckedIOException("无法保存 PDF", ex);
        }
        return name;
    }

    private Path resolve(String storedPath) {
        if (storedPath == null || !storedPath.matches("[a-f0-9-]{36}\\.pdf")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "PDF 文件不存在");
        }
        Path path = uploads.resolve(storedPath).normalize();
        if (!path.startsWith(uploads) || Files.isSymbolicLink(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "PDF 文件不存在");
        }
        return path;
    }

    public FileSystemResource read(String storedPath) {
        Path path = resolve(storedPath);
        if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "PDF 文件不存在");
        }
        return new FileSystemResource(path);
    }

    public void deleteAfterCommit(String storedPath) {
        if (storedPath != null) deleteOnCompletion(resolve(storedPath), TransactionSynchronization.STATUS_COMMITTED);
    }

    private void deleteOnCompletion(Path path, int deleteStatus) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == deleteStatus) {
                    try {
                        Files.deleteIfExists(path);
                    } catch (IOException ex) {
                        throw new UncheckedIOException("无法删除 PDF 文件", ex);
                    }
                }
            }
        });
    }
}
