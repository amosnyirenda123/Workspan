package com.workspan.workspanbackend.repository;

import com.workspan.workspanbackend.entity.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface TaskManagerRecipientRepository extends JpaRepository<UserAccount, UUID> {
    @Query("""
            select distinct account from UserAccount account
            where account.organization.id = :organizationId and account.status = 'ACTIVE' and (
                exists (select assignment.id from OrganizationRoleAssignment assignment
                        where assignment.user = account and assignment.role.scope = com.workspan.workspanbackend.entity.RoleScope.ORGANIZATION
                        and (lower(assignment.role.name) like '%project manager%' or lower(assignment.role.name) like '%chef de projet%'))
                or exists (select assignment.id from SpaceRoleAssignment assignment
                        where assignment.user = account and assignment.space.id = :spaceId
                        and assignment.role.scope = com.workspan.workspanbackend.entity.RoleScope.SPACE
                        and (lower(assignment.role.name) like '%project manager%' or lower(assignment.role.name) like '%chef de projet%'))
                or exists (select assignment.id from ProjectRoleAssignment assignment
                        where assignment.user = account and assignment.project.id = :projectId
                        and assignment.role.scope = com.workspan.workspanbackend.entity.RoleScope.PROJECT
                        and (lower(assignment.role.name) like '%project manager%' or lower(assignment.role.name) like '%chef de projet%'))
            )
            """)
    List<UserAccount> findProjectManagers(@Param("organizationId") UUID organizationId,
                                          @Param("spaceId") UUID spaceId,
                                          @Param("projectId") UUID projectId);
}
