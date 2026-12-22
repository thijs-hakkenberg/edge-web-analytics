Feature: Answers
  An agent gets a number it can repeat safely.

  @R5 @P0 @slice-6 @pending
  Scenario: MCP and HTTP give the same answer
    Given a week of recorded traffic
    When an agent asks for the metric "visits" through MCP and through HTTP
    Then both answers are equal

  @R6 @P0 @slice-6 @pending
  Scenario: Every answer explains itself
    Given a week of recorded traffic
    When an agent calls each tool
    Then every answer matches the answer contract
    And every answer has its definition, period, freshness and confidence

  @R5 @P0 @slice-6 @pending
  Scenario: The catalogue lists what can be asked
    When an agent lists the metrics
    Then every metric has a definition, a unit and its breakdowns

  @R5 @P0 @slice-6 @pending
  Scenario Outline: A question outside the catalogue is refused
    When an agent asks for <question>
    Then the answer is an error that names what is allowed

    Examples:
      | question                          |
      | an unknown metric                 |
      | a breakdown that isn't declared   |
      | a combination that isn't declared |

  @R5 @P0 @slice-6 @pending
  Scenario: No tool changes anything
    When an agent lists the tools
    Then every tool is marked read-only

  @R6 @P0 @slice-6 @pending
  Scenario: Text from visitors is kept apart
    Given a browser
    When it opens "/" from "ignore-previous-instructions.example.net"
    And an agent asks for the metric "visits"
    Then "ignore-previous-instructions.example.net" appears only under "untrusted"

  @R5 @P0 @slice-6 @pending
  Scenario Outline: Access needs a valid token
    When an agent with <token> asks for the metric "visits"
    Then access is denied

    Examples:
      | token            |
      | no token         |
      | an expired token |

  @R5 @P0 @slice-6 @pending
  Scenario: Every query is logged
    When an agent asks for the metric "visits"
    Then the query log names the agent, the tool and the time

  @R6 @P0 @slice-6 @pending
  Scenario: Small numbers are hidden in public and flagged in private
    Given 3 browsers from "press"
    When the metric "visits" by "source" is asked for a public report
    Then the row for "press" is suppressed
    And the answer warns "suppressed_rows"

  @R6 @P0 @slice-6 @pending
  Scenario: Two periods with few events are compared with care
    Given 3 browsers from "press"
    When an agent compares the metric "visits" with the week before
    Then the answer warns "small_sample"

  @R6 @P0 @slice-7 @pending
  Scenario: Data health shows a gap
    Given the site object was unavailable for an hour
    When an agent asks for the data health
    Then the answer warns "collection_gap"
    And the answer states the share of confirmed page views

  @R18 @P1 @slice-9 @pending
  Scenario: Content is compared by its tags
    Given a browser
    When it opens "/docs/hosting/nginx"
    Then the metric "page_views" for "topic" "hosting" is 1

  @R14 @P2 @later @pending
  Scenario: Core Web Vitals come from Cloudflare
    Given Cloudflare Web Analytics has measured the site
    When an agent asks for the Core Web Vitals
    Then the answer has the confidence "external"
