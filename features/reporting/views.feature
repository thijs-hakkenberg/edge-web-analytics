Feature: Fixed views

  @R13 @P1 @slice-9 @pending
  Scenario Outline: A view has a fixed layout
    Given a week of recorded traffic
    When a client opens the "<view>" view on two different days
    Then only the data differs

    Examples:
      | view                |
      | funnel overview     |
      | channel performance |
      | live hosts          |
