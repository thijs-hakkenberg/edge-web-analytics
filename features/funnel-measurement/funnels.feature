Feature: Funnels
  Conversions are counted by entry week, one cohort attribute at a time.

  @R2 @R3 @P0 @slice-4 @pending
  Scenario: A returning visitor converts days later
    Given a browser that first visited from "hn" on "2026-12-14"
    When it reports "copy_install" on "2026-12-17"
    Then the funnel "adopt" counts 1 at "copy_command" for entry week "2026-W51" and "source" "hn"
    And no stored event links the two page views

  @R3 @P0 @slice-4 @pending
  Scenario: A step counts once per browser
    Given a browser that first visited from "hn" on "2026-12-14"
    When it reports "copy_install" on "2026-12-15"
    And it reports "copy_install" on "2026-12-16"
    Then the funnel "adopt" counts 1 at "copy_command" for entry week "2026-W51"

  @R3 @P0 @slice-4 @pending
  Scenario: Reaching a later step fills in the ones before it
    Given a browser that first visited from "hn" on "2026-12-14"
    When it reports "copy_install" on "2026-12-14"
    Then the funnel "adopt" counts 1 at "install_section" for entry week "2026-W51"

  @R3 @P0 @slice-4 @pending
  Scenario: A new version of a funnel starts its own series
    Given a browser that first visited from "hn" on "2026-12-14"
    When the funnel "adopt" gets a new version
    And it reports "copy_install" on "2026-12-15"
    Then version 1 and version 2 of the funnel "adopt" are reported apart

  @R3 @P0 @slice-4 @pending
  Scenario: An invalid configuration does not ship
    Given a configuration in which a funnel uses an undeclared event
    When it is deployed
    Then the deployment is refused and names the event

  @R3 @P0 @slice-4 @pending
  Scenario: Cohort attributes are stored one at a time
    Given a browser that first visited from "hn" on "2026-12-14"
    When it reports "copy_install" on "2026-12-14"
    Then no stored event holds more than one cohort attribute
    And funnel events have a time rounded to the hour and no page view ID

  @R3 @P0 @slice-4 @pending
  Scenario: Engaged visitors are compared with everyone who became engaged
    Given 4 browsers that each made 2 visits
    When one of them reports "copy_install"
    Then the funnel "adopt" converts 1 of 4 for "engagement" "2-3"
