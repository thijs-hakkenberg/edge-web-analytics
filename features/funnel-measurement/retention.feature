Feature: Weekly retention

  @R16 @P1 @slice-9 @pending
  Scenario: A browser returns in a later week
    Given a browser that first visited from "hn" on "2026-12-01"
    When it opens "/" 3 times on "2026-12-15"
    Then the entry week "2026-W49" has 1 return after 2 weeks

  @R16 @P1 @slice-9 @pending
  Scenario: A return after 13 weeks starts a new cohort
    Given a browser that first visited from "hn" on "2026-09-07"
    When it opens "/" on "2026-12-15"
    Then the entry week "2026-W37" has 0 returns after 14 weeks
