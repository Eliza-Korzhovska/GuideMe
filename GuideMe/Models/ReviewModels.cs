namespace GuideMe.Models;

public class Review
{
    public string Id { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public string CreatedAt { get; set; } = string.Empty;
}

public class CreateReviewRequest
{
    public string? AuthorName { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
}
