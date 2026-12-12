namespace GuideMe.Models;

public class DocsData
{
    public List<DocCategory> Categories { get; set; } = [];
    public Dictionary<string, DocScenario> Scenarios { get; set; } = [];
}

public class DocCategory
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public List<DocCategoryItem> Items { get; set; } = [];
}

public class DocCategoryItem
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class DocScenario
{
    public string Title { get; set; } = string.Empty;
    public string RouteKeyQuestionId { get; set; } = string.Empty;
    public List<DocQuestion> Questions { get; set; } = [];
    public Dictionary<string, DocRoute> Routes { get; set; } = [];
    public Dictionary<string, RouteModifier> Modifiers { get; set; } = [];
}

public class RouteModifier
{
    public string StatusAppend { get; set; } = string.Empty;
    public List<string> ExtraSteps { get; set; } = [];
    public List<string> ExtraDocuments { get; set; } = [];
    public List<string> ExtraMistakes { get; set; } = [];
}

public class DocCategoryDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public List<DocScenarioDto> Items { get; set; } = [];
}

public class DocScenarioDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public List<DocQuestion> Questions { get; set; } = [];
}

public class DocQuestion
{
    public string Id { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public List<DocQuestionOption> Options { get; set; } = [];
}

public class DocQuestionOption
{
    public string Value { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

public class DocRouteRequest
{
    public string? ScenarioId { get; set; }
    public Dictionary<string, string>? Answers { get; set; }
}

public class DocRoute
{
    public string Title { get; set; } = string.Empty;
    public string StatusText { get; set; } = string.Empty;
    public string Disclaimer { get; set; } = string.Empty;
    public List<string> Steps { get; set; } = [];
    public List<string> Documents { get; set; } = [];
    public List<DocLocation> Locations { get; set; } = [];
    public List<string> Mistakes { get; set; } = [];
    public List<DocSource> Sources { get; set; } = [];
    public bool BridgeToBusiness { get; set; }
    public string? BridgeText { get; set; }
}

public class DocLocation
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Hours { get; set; } = string.Empty;
    public string? MapUrl { get; set; }
}

public class DocSource
{
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
}
