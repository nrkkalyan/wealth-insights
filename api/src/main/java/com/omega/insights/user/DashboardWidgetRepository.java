package com.omega.insights.user;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DashboardWidgetRepository extends JpaRepository<DashboardWidget, Long> {

    List<DashboardWidget> findByUserIdOrderByPosition(String userId);

    @Modifying
    @Query("delete from DashboardWidget d where d.userId = :userId")
    void deleteByUserId(String userId);
}
