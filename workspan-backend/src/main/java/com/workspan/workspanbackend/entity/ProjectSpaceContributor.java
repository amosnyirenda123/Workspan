package com.workspan.workspanbackend.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "project_space_contributors", uniqueConstraints =
        @UniqueConstraint(name = "uk_project_contributor_space", columnNames = {"project_id", "space_id"}))
public class ProjectSpaceContributor extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "space_id", nullable = false)
    private Space space;

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public Space getSpace() { return space; }
    public void setSpace(Space space) { this.space = space; }
}
