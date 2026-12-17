package com.omega.insights.user;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DashboardScreenRepository extends JpaRepository<DashboardScreen, Long> {

    List<DashboardScreen> findByUserIdOrderByPositionAscIdAsc(String userId);
}
