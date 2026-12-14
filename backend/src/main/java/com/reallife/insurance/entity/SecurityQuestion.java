package com.reallife.insurance.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "security_question")
public class SecurityQuestion {

    @Id
    @Column(name = "quest_id", length = 4, nullable = false)
    private String questId;

    @Column(name = "question", length = 100, nullable = false)
    private String question;

    protected SecurityQuestion() {
    }

    public SecurityQuestion(String questId, String question) {
        this.questId = questId;
        this.question = question;
    }

    public String getQuestId() {
        return questId;
    }

    public String getQuestion() {
        return question;
    }

    public void setQuestion(String question) {
        this.question = question;
    }
}
