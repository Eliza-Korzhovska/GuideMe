namespace GuideMe.Models;

public class DictionariesData
{
    public List<string> Districts { get; set; } = [];
    public List<ServiceCategory> Categories { get; set; } = [];
}

public class ServiceCategory
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public List<string> SubCategories { get; set; } = [];
}
