Feature: Page views
  Collection counts every page at the edge and joins it to what the script reports.

  @R1 @P0 @slice-1 @pending
  Scenario: A crawler does not become a visitor
    Given a client that never runs JavaScript
    When it opens "/" 10 times
    Then the metric "page_views" is 10
    And the metric "unique_daily" is 0

  @R8 @P0 @slice-1 @pending
  Scenario: Collection is down
    Given the site object is unavailable
    And a browser
    When it opens "/"
    Then the page is the same as the origin's

  @R8 @P0 @slice-1 @pending
  Scenario: Collection is slow
    Given the site object takes 10 seconds to answer
    And a browser
    When it opens "/"
    Then the page arrives without waiting for collection

  @R2 @P0 @slice-1 @pending
  Scenario: Personal data in a request is dropped
    Given a browser at the address "192.0.2.7"
    When it opens "/?utm_source=hn&email=ada@example.org"
    Then nothing stored contains "192.0.2.7"
    And nothing stored contains "ada@example.org"
    And a stored event has the path "/" and the source "hn"

  @R1 @P0 @slice-2 @pending
  Scenario: The script confirms the page view the server counted
    Given a browser
    When it opens "/"
    Then the metric "page_views" is 1
    And the metric "confirmed_page_views" is 1
    And the served and confirmed events share one page view ID

  @R1 @P0 @slice-2 @pending
  Scenario: A cached page still has a token of its own
    Given the origin lets "/" be cached
    And a browser
    When it opens "/" 2 times
    Then the two pages carry different tokens
    And the page tells browsers not to store it

  @R1 @P0 @slice-2 @pending
  Scenario: A repeated report
    Given a browser
    When it opens "/"
    And its last report arrives again
    Then the metric "confirmed_page_views" is 1
    And the metric "unique_daily" is 1

  @R1 @P0 @slice-2 @pending
  Scenario Outline: A report that can't be trusted is refused
    Given a browser
    When it sends a report with <fault>
    Then the report is refused
    And the metric "confirmed_page_views" is 0

    Examples:
      | fault                |
      | a forged token       |
      | an expired token     |
      | no token             |
      | an undeclared event  |
      | an undeclared field  |

  @R1 @P0 @slice-2 @pending
  Scenario: A flood of reports is limited
    Given a browser
    When it sends more reports than one page view can need
    Then later reports are refused

  @R1 @P0 @slice-2 @pending
  Scenario: Only an arrival starts a visit
    Given a browser
    When it opens "/" from "news.example.net"
    And it opens "/docs/start" from "example.org"
    Then the metric "visits" is 1
    And the metric "confirmed_page_views" is 2

  @R9 @P0 @slice-6 @pending
  Scenario: The engine reports on itself
    Given a browser
    When it opens "/"
    And an agent asks for the metric "page_views"
    Then there are traces for "collection", "projection" and "query"
    And no trace contains the browser's address or cookie

  @R1 @P0 @slice-7 @pending
  Scenario Outline: A page view that never reports is classified after 30 minutes
    Given <client>
    When it opens "/"
    And 31 minutes pass
    Then the metric "page_views" with confidence "<class>" is 1

    Examples:
      | client                                            | class        |
      | a browser that blocks the script                  | likely_human |
      | a declared crawler                                | bot_or_agent |
      | a client that never runs JavaScript               | unknown      |
