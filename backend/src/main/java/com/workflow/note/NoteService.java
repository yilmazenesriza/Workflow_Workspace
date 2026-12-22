package com.workflow.note;

import com.workflow.common.ApiErrors;
import com.workflow.config.CurrentUser;
import com.workflow.skill.Skill;
import com.workflow.skill.SkillRepository;
import com.workflow.user.UserAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class NoteService {
    private final NoteRepository noteRepository;
    private final SkillRepository skillRepository;
    private final CurrentUser currentUser;

    public NoteService(NoteRepository noteRepository, SkillRepository skillRepository, CurrentUser currentUser) {
        this.noteRepository = noteRepository;
        this.skillRepository = skillRepository;
        this.currentUser = currentUser;
    }

    public List<NoteDtos.NoteResponse> list(Long skillId) {
        UserAccount owner = currentUser.require();
        return noteRepository.findByOwnerOrderByUpdatedAtDesc(owner).stream()
                .filter(note -> skillId == null || (note.getSkill() != null && skillId.equals(note.getSkill().getId())))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public NoteDtos.NoteResponse create(NoteDtos.NoteRequest request) {
        Note note = new Note();
        note.setOwner(currentUser.require());
        apply(note, request);
        return toResponse(noteRepository.save(note));
    }

    @Transactional
    public NoteDtos.NoteResponse update(Long id, NoteDtos.NoteRequest request) {
        Note note = owned(id);
        apply(note, request);
        return toResponse(noteRepository.save(note));
    }

    @Transactional
    public void delete(Long id) {
        noteRepository.delete(owned(id));
    }

    private void apply(Note note, NoteDtos.NoteRequest request) {
        if (request.skillId() == null) {
            note.setSkill(null);
        } else {
            note.setSkill(ownedSkill(request.skillId()));
        }
        note.setTitle(request.title().trim());
        note.setContent(request.content() == null ? "" : request.content());
    }

    private Note owned(Long id) {
        return noteRepository.findByIdAndOwner(id, currentUser.require())
                .orElseThrow(() -> ApiErrors.notFound("Not bulunamadı"));
    }

    private Skill ownedSkill(Long id) {
        return skillRepository.findByIdAndOwner(id, currentUser.require())
                .orElseThrow(() -> ApiErrors.notFound("Beceri bulunamadı"));
    }

    private NoteDtos.NoteResponse toResponse(Note note) {
        Skill skill = note.getSkill();
        return new NoteDtos.NoteResponse(
                note.getId(),
                skill == null ? null : skill.getId(),
                skill == null ? null : skill.getName(),
                note.getTitle(),
                note.getContent(),
                note.getUpdatedAt());
    }
}
