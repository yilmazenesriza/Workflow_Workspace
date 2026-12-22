package com.workflow.note;

import com.workflow.skill.Skill;
import com.workflow.user.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {
    List<Note> findByOwnerOrderByUpdatedAtDesc(UserAccount owner);

    Optional<Note> findByIdAndOwner(Long id, UserAccount owner);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Note note set note.skill = null where note.skill = :skill")
    void detachSkill(Skill skill);
}
