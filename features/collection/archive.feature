Feature: Archive and rebuild

  @R12 @P1 @slice-9 @pending
  Scenario: Every count can be rebuilt from the archive
    Given a week of recorded traffic
    When the events are archived and every count is rebuilt from the archive
    Then the rebuilt counts equal the originals

  @R12 @P1 @slice-9 @pending
  Scenario: The archive keeps attributes apart
    Given a browser that first visited from "hn" on "2026-12-14"
    When it reports "copy_install"
    And the events are archived
    Then no archived event holds more than one cohort attribute

  @R15 @P2 @later @pending
  Scenario: Another storage backend gives the same counts
    Given a week of recorded traffic
    When the same events are projected by a second storage backend
    Then the rebuilt counts equal the originals
