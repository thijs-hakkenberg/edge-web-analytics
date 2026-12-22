Feature: Visitor state
  The browser carries its own progress. The server counts what is new and forgets.

  @R2 @P0 @slice-3 @pending
  Scenario: A browser is new once per day, week and month
    Given a browser that first visited from "hn" on "2026-12-14"
    When it opens "/" on "2026-12-14"
    And it opens "/" on "2026-12-15"
    And it opens "/" on "2026-12-21"
    Then the metric "unique_daily" is 3
    And the metric "unique_weekly" is 2
    And the metric "unique_monthly" is 1

  @R2 @P0 @slice-3 @pending
  Scenario: Only the script's report sets the cookie
    Given a browser
    When it opens "/"
    Then the page itself sets no cookie
    And the report's cookie is Secure, HttpOnly, SameSite=Lax and lasts 13 weeks

  @R2 @P0 @slice-3 @pending
  Scenario: No stored event identifies a browser
    Given a browser that first visited from "hn" on "2026-12-14"
    When it opens "/" on "2026-12-17"
    Then no stored event links the two page views
    And no stored event contains the whole cookie

  @R2 @P0 @slice-3 @pending
  Scenario: Progress starts again after 13 weeks
    Given a browser that first visited from "hn" on "2026-09-07"
    When it opens "/" from "github.example.net" on "2026-12-14"
    Then the funnel "adopt" counts 1 at "visit" for entry week "2026-W51"
    And the metric "unique_daily" on "2026-12-14" is 1

  @R2 @P0 @slice-3 @pending
  Scenario: A cookie that can't be read is treated as absent
    Given a browser with the cookie "vs=1.<script>.99"
    When it opens "/"
    Then the metric "unique_daily" is 1
    And nothing stored contains "<script>"

  @R7 @P0 @slice-3 @pending
  Scenario: A visitor who opts out
    Given a browser that sends Global Privacy Control
    When it opens "/"
    Then no cookie is set
    And the metric "page_views" is 1
    And the metric "unique_daily" is 0

  @R7 @P0 @slice-3 @pending
  Scenario: Opting out later removes the cookie
    Given a browser that first visited from "hn" on "2026-12-14"
    When it opts out
    And it opens "/" on "2026-12-15"
    Then its cookie is gone
    And the metric "unique_daily" on "2026-12-15" is 0
