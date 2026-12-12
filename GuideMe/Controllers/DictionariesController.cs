using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers
{
    public class DictionariesController : Controller
    {
        public IActionResult Index()
        {
            return View();
        }
    }
}
