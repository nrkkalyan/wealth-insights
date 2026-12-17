package com.omega.insights.user;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DashboardWidgetRepository extends JpaRepository<DashboardWidget, Long> {

    List<DashboardWidget> findByScreenIdOrderByPosition(Long screenId);

    List<DashboardWidget> findByUserId(String userId);

    @Modifying
    @Query("delete from DashboardWidget d where d.screenId = :screenId")
    void deleteByScreenId(Long screenId);
}
