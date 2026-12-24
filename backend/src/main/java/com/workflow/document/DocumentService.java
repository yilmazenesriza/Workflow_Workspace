package com.workflow.document;

import com.workflow.common.ApiErrors;
import com.workflow.config.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class DocumentService {
    private final DocumentRepository documentRepository;
    private final CurrentUser currentUser;

    public DocumentService(DocumentRepository documentRepository, CurrentUser currentUser) {
        this.documentRepository = documentRepository;
        this.currentUser = currentUser;
    }

    public List<DocumentDtos.DocumentResponse> list() {
        return documentRepository.findSummaries(currentUser.require()).stream()
                .map(item -> new DocumentDtos.DocumentResponse(
                        item.getId(),
                        item.getName(),
                        item.getOriginalFilename(),
                        item.getContentType(),
                        item.getSizeBytes(),
                        item.getUpdatedAt()))
                .toList();
    }

    @Transactional
    public DocumentDtos.DocumentResponse upload(String name, MultipartFile file) {
        StoredDocument document = new StoredDocument();
        document.setOwner(currentUser.require());
        applyFile(document, name, file);
        return toResponse(documentRepository.save(document));
    }

    @Transactional
    public DocumentDtos.DocumentResponse rename(Long id, String name) {
        StoredDocument document = owned(id);
        document.setName(cleanName(name));
        return toResponse(documentRepository.save(document));
    }

    @Transactional
    public DocumentDtos.DocumentResponse replace(Long id, MultipartFile file) {
        StoredDocument document = owned(id);
        applyFile(document, document.getName(), file);
        return toResponse(documentRepository.save(document));
    }

    public Download download(Long id) {
        StoredDocument document = owned(id);
        String contentType = document.getContentType() == null || document.getContentType().isBlank()
                ? "application/pdf"
                : document.getContentType();
        String name = DocumentFiles.downloadName(document.getName(), document.getOriginalFilename(), contentType);
        return new Download(name, contentType, document.getData());
    }

    public record Download(String filename, String contentType, byte[] data) {
    }

    private StoredDocument owned(Long id) {
        return documentRepository.findByIdAndOwner(id, currentUser.require())
                .orElseThrow(() -> ApiErrors.notFound("Belge bulunamadı"));
    }

    @Transactional
    public void delete(Long id) {
        documentRepository.delete(owned(id));
    }

    private void applyFile(StoredDocument document, String name, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiErrors.bad("PDF veya resim dosyası seç");
        }
        String original = file.getOriginalFilename() == null ? "belge.pdf" : file.getOriginalFilename();
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw ApiErrors.bad("Dosya okunamadı");
        }
        DocumentFiles.Detected detected = DocumentFiles.detect(original, bytes);
        document.setName(cleanName(name == null || name.isBlank() ? stripExtension(original) : name));
        document.setOriginalFilename(original);
        document.setContentType(detected.contentType());
        document.setSizeBytes(bytes.length);
        document.setData(bytes);
    }

    private DocumentDtos.DocumentResponse toResponse(StoredDocument document) {
        return new DocumentDtos.DocumentResponse(
                document.getId(),
                document.getName(),
                document.getOriginalFilename(),
                document.getContentType(),
                document.getSizeBytes(),
                document.getUpdatedAt());
    }

    private String cleanName(String name) {
        if (name == null || name.isBlank()) {
            throw ApiErrors.bad("Belge adı gerekli");
        }
        return name.trim();
    }

    private String stripExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot > 0 ? filename.substring(0, dot) : filename;
    }
}
