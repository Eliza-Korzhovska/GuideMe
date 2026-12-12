using GuideMe.Models;
using GuideMe.Services;
using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers;

[ApiController]
[Route("api/dictionaries")]
public class DictionariesController(DictionaryService dictionaryService) : ControllerBase
{
    [HttpGet]
    public ActionResult<DictionariesData> Get()
    {
        return Ok(dictionaryService.GetDictionaries());
    }
}
